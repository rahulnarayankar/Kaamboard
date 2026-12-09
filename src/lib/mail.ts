import type { PrismaClient } from "@/generated/prisma/client";
import { readEnv } from "@/lib/env";

const maxAttempts = 8;
const batchSize = 20;

export function mailEnabled() {
  return readEnv("SMTP_URL").length > 0;
}

export async function sendMail(message: { to: string; subject: string; text: string }) {
  const url = readEnv("SMTP_URL");

  if (!url) {
    return { sent: false as const };
  }

  try {
    const nodemailer = await import("nodemailer");
    const transport = nodemailer.createTransport(url);
    await transport.sendMail({
      from: readEnv("SMTP_FROM") || "Kaamboard <notices@localhost>",
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
    return { sent: true as const };
  } catch (error) {
    console.error(error);
    return { sent: false as const };
  }
}

/** Enqueue mail for durable delivery across instances. */
export async function queueMail(
  db: PrismaClient,
  message: { to: string; subject: string; text: string },
) {
  if (!mailEnabled()) {
    return { queued: false as const };
  }

  await db.mailOutbox.create({
    data: {
      to: message.to,
      subject: message.subject,
      text: message.text,
    },
  });

  return { queued: true as const };
}

/**
 * Send a batch of pending outbox rows. Safe to call from multiple instances —
 * rows are locked with lockedAt before send.
 */
export async function flushMailOutbox(db: PrismaClient, now = new Date()) {
  if (!mailEnabled()) {
    return { sent: 0, failed: 0 };
  }

  const staleLock = new Date(now.getTime() - 5 * 60 * 1000);
  const pending = await db.mailOutbox.findMany({
    where: {
      sentAt: null,
      attempts: { lt: maxAttempts },
      OR: [{ lockedAt: null }, { lockedAt: { lt: staleLock } }],
    },
    orderBy: { createdAt: "asc" },
    take: batchSize,
  });

  let sent = 0;
  let failed = 0;

  for (const row of pending) {
    const locked = await db.mailOutbox.updateMany({
      where: {
        id: row.id,
        sentAt: null,
        OR: [{ lockedAt: null }, { lockedAt: { lt: staleLock } }],
      },
      data: { lockedAt: now, attempts: { increment: 1 } },
    });

    if (locked.count === 0) {
      continue;
    }

    const result = await sendMail({ to: row.to, subject: row.subject, text: row.text });

    if (result.sent) {
      await db.mailOutbox.update({
        where: { id: row.id },
        data: { sentAt: new Date(), lockedAt: null, lastError: "" },
      });
      sent += 1;
      continue;
    }

    await db.mailOutbox.update({
      where: { id: row.id },
      data: { lockedAt: null, lastError: "SMTP send failed" },
    });
    failed += 1;
  }

  return { sent, failed };
}
