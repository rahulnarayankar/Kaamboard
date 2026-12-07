import bcrypt from "bcrypt";
import type { PrismaClient } from "@/generated/prisma/client";
import { appLink } from "@/lib/app-link";
import type { requireCurrentUser } from "@/lib/auth";
import { AuthError } from "@/lib/errors";
import { canCreatePasswordReset, canUseOneTimeLink } from "@/lib/permissions";
import { createSessionToken, hashSessionToken } from "@/lib/session-token";
import type { CompleteResetInput, PasswordResetInput } from "@/lib/validation";

const RESET_TTL_MS = 24 * 60 * 60 * 1000;

type Actor = Awaited<ReturnType<typeof requireCurrentUser>>;

function resetMessage(link: { usedAt: Date | null; expiresAt: Date } | null, now: Date) {
  if (!link) {
    return "This reset link is not valid.";
  }

  if (link.usedAt) {
    return "This reset link has already been used.";
  }

  if (link.expiresAt.getTime() <= now.getTime()) {
    return "This reset link has expired.";
  }

  return "This reset link is not valid.";
}

export async function createPasswordReset(db: PrismaClient, actor: Actor, input: PasswordResetInput) {
  if (!canCreatePasswordReset(actor.role)) {
    throw new AuthError("You cannot create a password reset link.", 403);
  }

  const membership = await db.membership.findUnique({
    where: {
      userId_workspaceId: { userId: input.userId, workspaceId: actor.workspaceId },
    },
  });

  if (!membership) {
    throw new AuthError("That person is not in this workspace.", 404);
  }

  const now = new Date();
  const token = createSessionToken();

  await db.$transaction([
    db.passwordReset.updateMany({
      where: { userId: input.userId, usedAt: null },
      data: { usedAt: now },
    }),
    db.passwordReset.create({
      data: {
        userId: input.userId,
        createdById: actor.id,
        tokenHash: hashSessionToken(token),
        expiresAt: new Date(now.getTime() + RESET_TTL_MS),
      },
    }),
  ]);

  return { url: appLink(`/reset/${token}`) };
}

export async function readPasswordReset(db: PrismaClient, token: string) {
  const link = await db.passwordReset.findUnique({
    where: { tokenHash: hashSessionToken(token) },
  });
  const now = new Date();

  if (!link || !canUseOneTimeLink(link, now)) {
    return {
      state: link?.usedAt ? ("used" as const) : link ? ("expired" as const) : ("invalid" as const),
      message: resetMessage(link, now),
    };
  }

  return { state: "open" as const };
}

export async function completePasswordReset(db: PrismaClient, input: CompleteResetInput) {
  const now = new Date();
  const tokenHash = hashSessionToken(input.token);
  const link = await db.passwordReset.findUnique({ where: { tokenHash } });

  if (!link || !canUseOneTimeLink(link, now)) {
    throw new AuthError(resetMessage(link, now), 400);
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  await db.$transaction(async (tx) => {
    const claimed = await tx.passwordReset.updateMany({
      where: { id: link.id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });

    if (claimed.count !== 1) {
      throw new AuthError("This reset link has already been used.", 400);
    }

    await tx.user.update({
      where: { id: link.userId },
      data: { passwordHash },
    });
    await tx.session.deleteMany({ where: { userId: link.userId } });
  });
}
