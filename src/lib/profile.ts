import type { PrismaClient } from "@/generated/prisma/client";
import type { Actor } from "@/lib/auth";
import { AuthError } from "@/lib/errors";
import { canViewPeople } from "@/lib/permissions";
import {
  contentDisposition,
  maxUploadBytes,
  readStoredFile,
  removeStoredFile,
  safeImageType,
  saveStoredFile,
} from "@/lib/storage";
import type { ProfileInput } from "@/lib/validation";

const profileSelect = {
  id: true,
  name: true,
  email: true,
  jobTitle: true,
  phone: true,
  extension: true,
  avatarKey: true,
  messageTone: true,
  presenceStatus: true,
  manager: { select: { id: true, name: true } },
} as const;

export function avatarPath(userId: string, avatarKey: string) {
  return avatarKey ? `/api/people/${userId}/avatar?v=${avatarKey.slice(0, 8)}` : null;
}

export async function getPersonProfile(db: PrismaClient, actor: Actor, userId: string) {
  requireProfile(actor);
  const user = await profileInWorkspace(db, actor.workspaceId, userId);
  const people =
    user.id === actor.id
      ? await db.membership.findMany({
          where: { workspaceId: actor.workspaceId, userId: { not: actor.id } },
          select: { user: { select: { id: true, name: true } } },
          orderBy: { user: { name: "asc" } },
        })
      : [];

  return {
    profile: toProfile(user, actor.id),
    people: people.map((person) => person.user),
  };
}

export async function updateOwnProfile(db: PrismaClient, actor: Actor, input: ProfileInput) {
  requireProfile(actor);

  if (input.managerId) {
    if (input.managerId === actor.id) {
      throw new AuthError("Choose someone else as project manager.", 400);
    }

    const manager = await db.membership.findFirst({
      where: { workspaceId: actor.workspaceId, userId: input.managerId },
      select: { userId: true },
    });

    if (!manager) {
      throw new AuthError("Choose a project manager from this workspace.", 400);
    }
  }

  await db.user.update({
    where: { id: actor.id },
    data: {
      jobTitle: input.jobTitle,
      phone: input.phone,
      extension: input.extension,
      messageTone: input.messageTone,
      presenceStatus: input.presenceStatus,
      managerId: input.managerId || null,
    },
  });

  return getPersonProfile(db, actor, actor.id);
}

export async function saveOwnAvatar(db: PrismaClient, actor: Actor, file: { filename: string; bytes: Buffer }) {
  requireProfile(actor);
  const imageType = safeImageType(file.bytes);

  if (!imageType) {
    throw new AuthError("Choose a PNG, JPEG, GIF, or WebP image.", 400);
  }

  if (file.bytes.length === 0) {
    throw new AuthError("Choose a picture.", 400);
  }

  if (file.bytes.length > maxUploadBytes()) {
    throw new AuthError("That file is larger than the upload limit.", 400);
  }

  const current = await db.user.findUnique({ where: { id: actor.id }, select: { avatarKey: true } });
  const storageKey = await saveStoredFile(file.bytes);

  try {
    await db.user.update({ where: { id: actor.id }, data: { avatarKey: storageKey } });
  } catch (error) {
    await removeStoredFile(storageKey);
    throw error;
  }

  if (current?.avatarKey) {
    await removeStoredFile(current.avatarKey);
  }

  return getPersonProfile(db, actor, actor.id);
}

export async function openAvatar(db: PrismaClient, actor: Actor, userId: string) {
  requireProfile(actor);
  const user = await profileInWorkspace(db, actor.workspaceId, userId);

  if (!user.avatarKey) {
    throw new AuthError("That picture was not found.", 404);
  }

  const bytes = await readStoredFile(user.avatarKey);
  const imageType = safeImageType(bytes);

  if (!imageType) {
    throw new AuthError("That picture was not found.", 404);
  }

  return {
    bytes,
    headers: {
      "Content-Type": imageType,
      "Content-Disposition": contentDisposition("profile", true),
      "Cache-Control": "private, max-age=3600",
    },
  };
}

function requireProfile(actor: Actor) {
  if (!canViewPeople(actor.role)) {
    throw new AuthError("Sign in to continue.", 401);
  }
}

async function profileInWorkspace(db: PrismaClient, workspaceId: string, userId: string) {
  const membership = await db.membership.findFirst({
    where: { workspaceId, userId },
    select: { user: { select: profileSelect } },
  });

  if (!membership) {
    throw new AuthError("That person was not found.", 404);
  }

  return membership.user;
}

function toProfile(
  user: {
    id: string;
    name: string;
    email: string;
    jobTitle: string;
    phone: string;
    extension: string;
    avatarKey: string;
    messageTone: string;
    presenceStatus: string;
    manager: { id: string; name: string } | null;
  },
  actorId: string,
) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.jobTitle,
    phone: user.phone,
    extension: user.extension,
    manager: user.manager,
    image: avatarPath(user.id, user.avatarKey),
    messageTone: user.id === actorId ? user.messageTone : "",
    presenceStatus: user.presenceStatus === "inactive" || user.presenceStatus === "away" ? user.presenceStatus : "active",
    mine: user.id === actorId,
  };
}
