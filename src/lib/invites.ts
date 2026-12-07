import bcrypt from "bcrypt";
import type { PrismaClient } from "@/generated/prisma/client";
import { appLink } from "@/lib/app-link";
import { accountInclude, openSession, toPublicUser, type requireCurrentUser } from "@/lib/auth";
import { AuthError, isUniqueViolation } from "@/lib/errors";
import { canInvite, canUseOneTimeLink } from "@/lib/permissions";
import { createSessionToken, hashSessionToken } from "@/lib/session-token";
import type { AcceptInviteInput, InviteInput } from "@/lib/validation";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

type Actor = Awaited<ReturnType<typeof requireCurrentUser>>;

function inviteMessage(invite: { usedAt: Date | null; expiresAt: Date } | null, now: Date) {
  if (!invite) {
    return "This invite link is not valid.";
  }

  if (invite.usedAt) {
    return "This invite has already been used.";
  }

  if (invite.expiresAt.getTime() <= now.getTime()) {
    return "This invite has expired.";
  }

  return "This invite link is not valid.";
}

export async function listInvites(db: PrismaClient, actor: Actor) {
  if (!canInvite(actor.role)) {
    throw new AuthError("You cannot invite people.", 403);
  }

  const now = new Date();
  const invites = await db.invite.findMany({
    where: { workspaceId: actor.workspaceId, usedAt: null },
    orderBy: { createdAt: "desc" },
  });

  return invites.map((invite) => ({
    id: invite.id,
    email: invite.email,
    expiresAt: invite.expiresAt,
    expired: invite.expiresAt.getTime() <= now.getTime(),
  }));
}

export async function createInvite(db: PrismaClient, actor: Actor, input: InviteInput) {
  if (!canInvite(actor.role)) {
    throw new AuthError("You cannot invite people.", 403);
  }

  const existingUser = await db.user.findUnique({ where: { email: input.email } });

  if (existingUser) {
    throw new AuthError("That person already has an account.", 400);
  }

  const now = new Date();
  const pending = await db.invite.findFirst({
    where: {
      workspaceId: actor.workspaceId,
      email: input.email,
      usedAt: null,
      expiresAt: { gt: now },
    },
  });

  if (pending) {
    throw new AuthError("An invite is already waiting for that email.", 400);
  }

  const token = createSessionToken();
  const invite = await db.invite.create({
    data: {
      email: input.email,
      tokenHash: hashSessionToken(token),
      expiresAt: new Date(now.getTime() + INVITE_TTL_MS),
      workspaceId: actor.workspaceId,
      createdById: actor.id,
    },
  });

  return {
    invite: {
      id: invite.id,
      email: invite.email,
      expiresAt: invite.expiresAt,
    },
    url: appLink(`/invite/${token}`),
  };
}

export async function readInvite(db: PrismaClient, token: string) {
  const invite = await db.invite.findUnique({
    where: { tokenHash: hashSessionToken(token) },
  });
  const now = new Date();

  if (!invite || !canUseOneTimeLink(invite, now)) {
    return {
      state: invite?.usedAt ? ("used" as const) : invite ? ("expired" as const) : ("invalid" as const),
      message: inviteMessage(invite, now),
    };
  }

  const account = await db.user.findUnique({ where: { email: invite.email } });

  return {
    state: "open" as const,
    email: invite.email,
    accountExists: Boolean(account),
  };
}

export async function acceptInvite(
  db: PrismaClient,
  input: AcceptInviteInput,
  currentUser: { id: string; email: string } | null,
) {
  const now = new Date();
  const tokenHash = hashSessionToken(input.token);
  const existingInvite = await db.invite.findUnique({ where: { tokenHash } });

  if (!existingInvite || !canUseOneTimeLink(existingInvite, now)) {
    throw new AuthError(inviteMessage(existingInvite, now), 400);
  }

  const existingUser = await db.user.findUnique({ where: { email: existingInvite.email } });
  let passwordHash: string | null = null;

  if (!existingUser) {
    const name = input.name?.trim() ?? "";
    const password = input.password ?? "";

    if (!name) {
      throw new AuthError("Enter your name.", 400);
    }

    if (password.length < 8) {
      throw new AuthError("Use at least 8 characters.", 400);
    }

    passwordHash = await bcrypt.hash(password, 12);
  } else if (!currentUser || currentUser.email !== existingInvite.email) {
    throw new AuthError("Sign in with that email to accept this invite.", 403);
  }

  try {
    return await db.$transaction(async (tx) => {
      const claimed = await tx.invite.updateMany({
        where: { id: existingInvite.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });

      if (claimed.count !== 1) {
        throw new AuthError("This invite has already been used.", 400);
      }

      if (existingUser) {
        await tx.membership.upsert({
          where: {
            userId_workspaceId: {
              userId: existingUser.id,
              workspaceId: existingInvite.workspaceId,
            },
          },
          update: {},
          create: {
            userId: existingUser.id,
            workspaceId: existingInvite.workspaceId,
            role: "MEMBER",
          },
        });
      }

      const user = existingUser
        ? await tx.user.findUniqueOrThrow({
            where: { id: existingUser.id },
            include: accountInclude,
          })
        : await tx.user.create({
            data: {
              name: input.name?.trim() ?? "",
              email: existingInvite.email,
              passwordHash: passwordHash ?? "",
              memberships: {
                create: { workspaceId: existingInvite.workspaceId, role: "MEMBER" },
              },
            },
            include: accountInclude,
          });

      const session = await openSession(tx as unknown as PrismaClient, user.id);

      return {
        token: session.token,
        expiresAt: session.expiresAt,
        user: toPublicUser(user),
      };
    });
  } catch (error) {
    if (error instanceof AuthError) {
      throw error;
    }

    if (isUniqueViolation(error)) {
      throw new AuthError("That person already has an account.", 400);
    }

    throw error;
  }
}
