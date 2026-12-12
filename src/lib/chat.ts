import type { PrismaClient } from "@/generated/prisma/client";
import type { Actor } from "@/lib/auth";
import { AuthError } from "@/lib/errors";
import { canUseChat } from "@/lib/permissions";
import { initials } from "@/lib/initials";
import { avatarPath } from "@/lib/profile";
import {
  contentDisposition,
  maxUploadBytes,
  readStoredFile,
  removeStoredFile,
  safeImageType,
  saveStoredFile,
} from "@/lib/storage";
import type { AddChatMembersInput, ChatVoteInput, OpenDirectChatInput, OpenGroupChatInput } from "@/lib/validation";

const messageLimit = 80;

type RoomRecord = {
  id: string;
  key: string;
  kind: "WORKSPACE" | "TEAM" | "DIRECT" | "GROUP";
  name: string;
  updatedAt: Date;
  team: { name: string } | null;
  messages: { body: string; kind: string; createdAt: Date; author: { name: string } }[];
};

const messageInclude = {
  author: { select: { id: true, name: true, avatarKey: true } },
  image: { select: { id: true } },
  poll: {
    include: {
      options: {
        orderBy: { position: "asc" as const },
        include: { votes: { select: { userId: true } } },
      },
    },
  },
};

function requireChat(actor: Actor) {
  if (!canUseChat(actor.role)) {
    throw new AuthError("Sign in to continue.", 401);
  }
}

function directKey(leftId: string, rightId: string) {
  const [first, second] = [leftId, rightId].sort();
  return `dm:${first}:${second}`;
}

function directIds(key: string) {
  return key.startsWith("dm:") ? key.slice(3).split(":") : [];
}

async function ensureRoom(
  db: PrismaClient,
  data: { key: string; kind: "WORKSPACE" | "TEAM" | "DIRECT"; workspaceId: string; teamId?: string },
) {
  const existing = await db.chatRoom.findUnique({
    where: { key: data.key },
    select: { id: true },
  });
  if (existing) {
    return existing;
  }

  try {
    return await db.chatRoom.create({
      data,
      select: { id: true },
    });
  } catch {
    return db.chatRoom.findUniqueOrThrow({
      where: { key: data.key },
      select: { id: true },
    });
  }
}

export async function listChat(db: PrismaClient, actor: Actor) {
  requireChat(actor);
  const [memberships, people] = await Promise.all([
    db.teamMember.findMany({
      where: { userId: actor.id, team: { workspaceId: actor.workspaceId } },
      select: { teamId: true },
    }),
    db.membership.findMany({
      where: { workspaceId: actor.workspaceId, userId: { not: actor.id } },
      select: { user: { select: { id: true, name: true, avatarKey: true, presenceStatus: true } } },
      orderBy: { user: { name: "asc" } },
    }),
  ]);

  const teamKeys = memberships.map((membership) => `team:${membership.teamId}`);
  const existingRooms =
    teamKeys.length === 0
      ? []
      : await db.chatRoom.findMany({
          where: { key: { in: teamKeys } },
          select: { key: true },
        });
  const existingKeys = new Set(existingRooms.map((room) => room.key));

  for (const membership of memberships) {
    const key = `team:${membership.teamId}`;
    if (existingKeys.has(key)) {
      continue;
    }
    await ensureRoom(db, {
      key,
      kind: "TEAM",
      workspaceId: actor.workspaceId,
      teamId: membership.teamId,
    });
  }

  const rooms = await db.chatRoom.findMany({
    where: {
      workspaceId: actor.workspaceId,
      OR: [
        { kind: "TEAM", team: { members: { some: { userId: actor.id } } } },
        { kind: "DIRECT", OR: [{ key: { startsWith: `dm:${actor.id}:` } }, { key: { endsWith: `:${actor.id}` } }] },
      ],
    },
    include: {
      team: { select: { name: true } },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { author: { select: { name: true } } },
      },
    },
  });
  const names = await namesForDirects(db, rooms, actor.id);
  const listed = rooms
    .map((room) => toRoom(room, actor, names))
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));

  return {
    rooms: listed,
    people: people.map((person) => ({
      id: person.user.id,
      name: person.user.name,
      image: avatarPath(person.user.id, person.user.avatarKey),
      presenceStatus: person.user.presenceStatus,
    })),
  };
}

export async function openDirectChat(db: PrismaClient, actor: Actor, input: OpenDirectChatInput) {
  requireChat(actor);

  if (input.userId === actor.id) {
    throw new AuthError("Choose someone else.", 400);
  }

  const member = await db.membership.findFirst({
    where: { workspaceId: actor.workspaceId, userId: input.userId },
    select: { userId: true },
  });

  if (!member) {
    throw new AuthError("Choose someone from this workspace.", 400);
  }

  const room = await ensureRoom(db, {
    key: directKey(actor.id, input.userId),
    kind: "DIRECT",
    workspaceId: actor.workspaceId,
  });

  return { id: room.id };
}

export async function openGroupChat(_db: PrismaClient, _actor: Actor, _input: OpenGroupChatInput) {
  throw new AuthError("Group chats are not available. Use a team or direct message.", 400);
}

export async function getChatRoom(db: PrismaClient, actor: Actor, roomId: string) {
  requireChat(actor);
  const room = await readableRoom(db, actor, roomId);
  const messages = await db.chatMessage.findMany({
    where: { roomId: room.id },
    orderBy: { createdAt: "desc" },
    take: messageLimit,
    include: messageInclude,
  });
  const names = await namesForDirects(db, [room], actor.id);

  return {
    room: toRoom(room, actor, names),
    members: await listRoomPeople(db, room, actor.id),
    messages: messages.reverse().map((message) => toMessage(message, actor.id)),
  };
}

/** Incremental chat poll — new messages after a cursor plus optional poll refreshes. */
export async function syncChatRoom(
  db: PrismaClient,
  actor: Actor,
  roomId: string,
  options: { after?: string; pollIds?: string[]; knownIds?: string[] } = {},
) {
  requireChat(actor);
  const room = await readableRoom(db, actor, roomId);
  const afterId = options.after?.trim() || "";
  const pollIds = [...new Set((options.pollIds ?? []).map((id) => id.trim()).filter(Boolean))].slice(0, 40);
  const knownIds = [...new Set((options.knownIds ?? []).map((id) => id.trim()).filter(Boolean))].slice(0, 120);

  const cursor = afterId
    ? await db.chatMessage.findFirst({
        where: { id: afterId, roomId: room.id },
        select: { id: true, createdAt: true },
      })
    : null;
  const newer = cursor
    ? await db.chatMessage.findMany({
        where: {
          roomId: room.id,
          createdAt: { gt: cursor.createdAt },
        },
        orderBy: { createdAt: "asc" },
        take: messageLimit,
        include: messageInclude,
      })
    : [];
  const polls =
    pollIds.length > 0
      ? await db.chatMessage.findMany({
          where: {
            roomId: room.id,
            id: { in: pollIds },
            kind: "POLL",
          },
          include: messageInclude,
        })
      : [];
  const stillThere =
    knownIds.length > 0
      ? await db.chatMessage.findMany({
          where: { roomId: room.id, id: { in: knownIds } },
          select: { id: true },
        })
      : [];
  const present = new Set(stillThere.map((message) => message.id));
  const removed = knownIds.filter((id) => !present.has(id));

  return {
    messages: newer.map((message) => toMessage(message, actor.id)),
    polls: polls.map((message) => toMessage(message, actor.id)),
    removed,
  };
}

export async function deleteChatMessage(db: PrismaClient, actor: Actor, messageId: string) {
  requireChat(actor);
  const message = await db.chatMessage.findFirst({
    where: { id: messageId },
    select: {
      id: true,
      authorId: true,
      roomId: true,
      image: { select: { storageKey: true } },
    },
  });

  if (!message) {
    throw new AuthError("That message was not found.", 404);
  }

  await readableRoom(db, actor, message.roomId);

  if (message.authorId !== actor.id) {
    throw new AuthError("You can only remove your own messages.", 403);
  }

  await db.chatMessage.delete({ where: { id: message.id } });
  await db.chatRoom.update({ where: { id: message.roomId }, data: { updatedAt: new Date() } });

  if (message.image?.storageKey) {
    await removeStoredFile(message.image.storageKey).catch(() => undefined);
  }

  return { ok: true as const, id: message.id };
}

export async function addChatMembers(db: PrismaClient, actor: Actor, roomId: string, input: AddChatMembersInput) {
  requireChat(actor);
  const room = await readableRoom(db, actor, roomId);

  if (room.kind !== "TEAM") {
    throw new AuthError("Add people from a team chat.", 400);
  }

  const current = await db.teamMember.findMany({ where: { teamId: room.teamId ?? "" }, select: { userId: true } });
  const already = new Set(current.map((member) => member.userId));
  const requested = [...new Set(input.memberIds.filter((id) => id && !already.has(id)))];

  if (requested.length === 0) {
    throw new AuthError("Choose someone who is not already in this chat.", 400);
  }

  const people = await db.membership.findMany({
    where: { workspaceId: actor.workspaceId, userId: { in: requested } },
    select: { userId: true },
  });

  if (people.length !== requested.length) {
    throw new AuthError("Choose people from this workspace.", 400);
  }

  const team = await db.team.findFirst({
    where: { id: room.teamId ?? "", workspaceId: actor.workspaceId },
    select: { createdById: true },
  });

  if (!team || (actor.role !== "OWNER" && team.createdById !== actor.id)) {
    throw new AuthError("You cannot add people to this team.", 403);
  }

  await db.teamMember.createMany({
    data: people.map((person) => ({ teamId: room.teamId ?? "", userId: person.userId })),
  });

  return { id: room.id };
}

export async function postChatMessage(
  db: PrismaClient,
  actor: Actor,
  roomId: string,
  input: { body: string; kind?: "TEXT" | "CODE" | "POLL"; language?: string; options?: string[] },
) {
  requireChat(actor);
  const room = await readableRoom(db, actor, roomId);
  const kind = input.kind ?? "TEXT";
  const message = await db.chatMessage.create({
    data: {
      roomId: room.id,
      authorId: actor.id,
      body: input.body,
      kind,
      language: kind === "CODE" ? (input.language ?? "").slice(0, 40) : "",
      poll:
        kind === "POLL"
          ? {
              create: {
                options: {
                  create: (input.options ?? []).map((label, position) => ({ label, position })),
                },
              },
            }
          : undefined,
    },
    include: messageInclude,
  });
  await db.chatRoom.update({ where: { id: room.id }, data: { updatedAt: new Date() } });

  return { message: toMessage(message, actor.id) };
}

export async function postChatImage(
  db: PrismaClient,
  actor: Actor,
  roomId: string,
  file: { filename: string; bytes: Buffer },
) {
  requireChat(actor);
  const room = await readableRoom(db, actor, roomId);
  const imageType = safeImageType(file.bytes);

  if (!imageType) {
    throw new AuthError("Choose a PNG, JPEG, GIF, or WebP image.", 400);
  }

  if (file.bytes.length > maxUploadBytes()) {
    throw new AuthError("That file is larger than the upload limit.", 400);
  }

  const storageKey = await saveStoredFile(file.bytes);

  try {
    const message = await db.chatMessage.create({
      data: {
        roomId: room.id,
        authorId: actor.id,
        body: "Image",
        kind: "IMAGE",
        image: {
          create: {
            filename: file.filename.slice(0, 200) || "image",
            contentType: imageType,
            size: file.bytes.length,
            storageKey,
          },
        },
      },
      include: messageInclude,
    });
    await db.chatRoom.update({ where: { id: room.id }, data: { updatedAt: new Date() } });
    return { message: toMessage(message, actor.id) };
  } catch (error) {
    await removeStoredFile(storageKey);
    throw error;
  }
}

export async function openChatImage(db: PrismaClient, actor: Actor, imageId: string) {
  requireChat(actor);
  const image = await db.chatImage.findFirst({
    where: { id: imageId, message: { room: { workspaceId: actor.workspaceId } } },
    select: { storageKey: true, filename: true, message: { select: { roomId: true } } },
  });

  if (!image) {
    throw new AuthError("That image was not found.", 404);
  }

  await readableRoom(db, actor, image.message.roomId);
  const bytes = await readStoredFile(image.storageKey);
  const imageType = safeImageType(bytes);

  if (!imageType) {
    throw new AuthError("That image was not found.", 404);
  }

  return {
    bytes,
    headers: {
      "Content-Type": imageType,
      "Content-Disposition": contentDisposition(image.filename, true),
      "Cache-Control": "private, max-age=3600",
    },
  };
}

export async function voteChatPoll(db: PrismaClient, actor: Actor, pollId: string, input: ChatVoteInput) {
  requireChat(actor);
  const poll = await db.chatPoll.findFirst({
    where: { id: pollId },
    include: { message: { select: { roomId: true } }, options: { select: { id: true } } },
  });

  if (!poll || !poll.options.some((option) => option.id === input.optionId)) {
    throw new AuthError("That poll was not found.", 404);
  }

  await readableRoom(db, actor, poll.message.roomId);
  await db.$transaction([
    db.chatPollVote.deleteMany({ where: { pollId: poll.id, userId: actor.id } }),
    db.chatPollVote.create({ data: { pollId: poll.id, optionId: input.optionId, userId: actor.id } }),
  ]);
  const fresh = await db.chatMessage.findFirst({ where: { poll: { id: poll.id } }, include: messageInclude });

  if (!fresh) {
    throw new AuthError("That poll was not found.", 404);
  }

  return { message: toMessage(fresh, actor.id) };
}

async function readableRoom(db: PrismaClient, actor: Actor, roomId: string) {
  const room = await db.chatRoom.findFirst({
    where: { id: roomId, workspaceId: actor.workspaceId },
    include: {
      team: { select: { name: true, members: { where: { userId: actor.id }, select: { id: true } } } },
      members: { where: { userId: actor.id }, select: { id: true } },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { author: { select: { name: true } } },
      },
    },
  });
  const allowed =
    (room?.kind === "TEAM" && (room.team?.members.length ?? 0) > 0) ||
    (room?.kind === "DIRECT" && directIds(room.key).includes(actor.id));

  if (!room || !allowed) {
    throw new AuthError("That conversation was not found.", 404);
  }

  return room;
}

async function namesForDirects(db: PrismaClient, rooms: { kind: string; key: string }[], actorId: string) {
  const ids = [
    ...new Set(
      rooms
        .filter((room) => room.kind === "DIRECT")
        .flatMap((room) => directIds(room.key))
        .filter((id) => id !== actorId),
    ),
  ];

  if (ids.length === 0) {
    return new Map<string, { name: string; image: string | null; presenceStatus: string }>();
  }

  const users = await db.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, avatarKey: true, presenceStatus: true },
  });
  return new Map(
    users.map((user) => [
      user.id,
      { name: user.name, image: avatarPath(user.id, user.avatarKey), presenceStatus: user.presenceStatus },
    ]),
  );
}

function toRoom(
  room: RoomRecord,
  actor: Actor,
  names: Map<string, { name: string; image: string | null; presenceStatus: string }>,
) {
  const latest = room.messages[0];
  const otherId = directIds(room.key).find((id) => id !== actor.id) ?? "";
  const person = names.get(otherId);
  const title =
    room.kind === "WORKSPACE"
      ? actor.workspaceName
      : room.kind === "TEAM"
        ? (room.team?.name ?? "Team")
        : room.kind === "GROUP"
          ? room.name || "Group"
          : (person?.name ?? "Individual");

  return {
    id: room.id,
    kind: room.kind,
    title,
    initials: initials(title),
    image: room.kind === "DIRECT" ? (person?.image ?? null) : null,
    peerId: room.kind === "DIRECT" ? otherId : null,
    peerPresence: room.kind === "DIRECT" ? (person?.presenceStatus ?? "active") : null,
    preview: latest ? `${latest.author.name}: ${previewText(latest)}`.slice(0, 120) : "No messages yet",
    updatedAt: room.updatedAt.toISOString(),
  };
}

async function listRoomPeople(
  db: PrismaClient,
  room: { id: string; kind: string; key: string; teamId: string | null },
  actorId: string,
) {
  if (room.kind === "GROUP") {
    const rows = await db.chatMember.findMany({
      where: { roomId: room.id },
      include: { user: { select: { id: true, name: true } } },
      orderBy: { user: { name: "asc" } },
    });
    return rows.map((row) => row.user);
  }

  if (room.kind === "TEAM" && room.teamId) {
    const rows = await db.teamMember.findMany({
      where: { teamId: room.teamId },
      include: { user: { select: { id: true, name: true } } },
      orderBy: { user: { name: "asc" } },
    });
    return rows.map((row) => row.user);
  }

  if (room.kind === "DIRECT") {
    const otherId = directIds(room.key).find((id) => id !== actorId);
    const user = otherId
      ? await db.user.findUnique({ where: { id: otherId }, select: { id: true, name: true } })
      : null;
    return user ? [user] : [];
  }

  return [];
}

function previewText(message: { body: string; kind: string }) {
  if (message.kind === "IMAGE") {
    return "Image";
  }

  if (message.kind === "CODE") {
    return "Code snippet";
  }

  return message.body;
}

function toMessage(
  message: {
    id: string;
    body: string;
    kind: string;
    language: string;
    createdAt: Date;
    author: { id: string; name: string; avatarKey: string };
    image: { id: string } | null;
    poll: {
      id: string;
      options: { id: string; label: string; votes: { userId: string }[] }[];
    } | null;
  },
  actorId: string,
) {
  return {
    id: message.id,
    body: message.body,
    kind: message.kind,
    language: message.language,
    createdAt: message.createdAt.toISOString(),
    author: {
      id: message.author.id,
      name: message.author.name,
      image: avatarPath(message.author.id, message.author.avatarKey),
    },
    image: message.image ? { id: message.image.id } : null,
    poll: message.poll
      ? {
          id: message.poll.id,
          options: message.poll.options.map((option) => ({
            id: option.id,
            label: option.label,
            votes: option.votes.length,
            mine: option.votes.some((vote) => vote.userId === actorId),
          })),
        }
      : null,
  };
}
