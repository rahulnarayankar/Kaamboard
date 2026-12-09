import type { PrismaClient } from "@/generated/prisma/client";
import type { Actor } from "@/lib/auth";
import { AuthError } from "@/lib/errors";
import { flushMailOutbox, queueMail } from "@/lib/mail";
import { mentionedUserIds } from "@/lib/mentions";

export async function notifyMentions(
  db: PrismaClient,
  actor: Actor,
  issue: { id: string; number: number; title: string; projectId: string; projectKey: string },
  body: string,
) {
  const members = await db.projectMember.findMany({
    where: { projectId: issue.projectId },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  const ids = mentionedUserIds(
    body,
    members.map((member) => ({ id: member.user.id, name: member.user.name })),
    actor.id,
  );

  for (const userId of ids) {
    const person = members.find((member) => member.user.id === userId);

    if (!person) {
      continue;
    }

    const text = `${actor.name} mentioned you on ${issue.projectKey}-${issue.number} ${issue.title}`;
    await db.notification.create({
      data: { userId, actorId: actor.id, issueId: issue.id, body: text },
    });
    await queueMail(db, { to: person.user.email, subject: text, text: `${text}\n\n${body}` });
  }

  if (ids.length > 0) {
    void flushMailOutbox(db).catch((error) => console.error(error));
  }

  return ids.length;
}

export async function listNotifications(db: PrismaClient, actor: Actor) {
  const notes = await db.notification.findMany({
    where: { userId: actor.id },
    include: { issue: { select: { number: true, projectId: true } } },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return notes.map((note) => ({
    id: note.id,
    body: note.body,
    createdAt: note.createdAt.toISOString(),
    read: note.readAt !== null,
    href: `/projects/${note.issue.projectId}/issues/${note.issue.number}`,
  }));
}

export async function markNotificationRead(db: PrismaClient, actor: Actor, notificationId: string) {
  const note = await db.notification.findFirst({ where: { id: notificationId, userId: actor.id } });

  if (!note) {
    throw new AuthError("That notification was not found.", 404);
  }

  if (note.readAt) {
    return { id: note.id, read: true };
  }

  const saved = await db.notification.update({
    where: { id: note.id },
    data: { readAt: new Date() },
  });

  return { id: saved.id, read: true };
}
