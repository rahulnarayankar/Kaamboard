import type { PrismaClient } from "@/generated/prisma/client";
import {
  projectMemberWhere,
  requireMessagePoster,
  requireMessageReader,
  requireProjectRole,
  visibleProjectWhere,
} from "@/lib/access";
import type { Actor } from "@/lib/auth";
import { AuthError } from "@/lib/errors";
import type { CreateMessageInput, MessageCommentInput } from "@/lib/validation";

const personSelect = { select: { id: true, name: true } } as const;

async function projectAccess(db: PrismaClient, actor: Actor, projectId: string) {
  const role = await requireProjectRole(db, actor, projectId);
  const project = await db.project.findFirstOrThrow({
    where: projectMemberWhere(actor, projectId),
    include: {
      team: { select: { name: true } },
    },
  });

  return { project, role };
}

export async function listMessages(db: PrismaClient, actor: Actor, projectId: string) {
  const { project, role } = await projectAccess(db, actor, projectId);
  const messages = await db.message.findMany({
    where: { projectId },
    include: { author: personSelect, _count: { select: { comments: true } } },
    orderBy: { createdAt: "desc" },
  });

  return {
    project: {
      id: project.id,
      name: project.name,
      key: project.key,
      figmaUrl: project.figmaUrl,
      teamName: project.team?.name ?? null,
    },
    role,
    messages: messages.map((message) => ({
      id: message.id,
      title: message.title,
      body: message.body,
      createdAt: message.createdAt.toISOString(),
      author: { id: message.author.id, name: message.author.name },
      commentCount: message._count.comments,
    })),
  };
}

export async function createMessage(db: PrismaClient, actor: Actor, projectId: string, input: CreateMessageInput) {
  const { role } = await projectAccess(db, actor, projectId);
  requireMessagePoster(role);
  const message = await db.message.create({
    data: {
      projectId,
      authorId: actor.id,
      title: input.title,
      body: input.body ?? "",
    },
  });

  return { id: message.id, title: message.title };
}

export async function getMessage(db: PrismaClient, actor: Actor, messageId: string) {
  const message = await db.message.findFirst({
    where: {
      id: messageId,
      project: visibleProjectWhere(actor),
    },
    include: {
      author: personSelect,
      comments: { include: { author: personSelect }, orderBy: { createdAt: "asc" } },
      project: {
        include: {
          team: { select: { name: true } },
          members: { where: { userId: actor.id }, select: { role: true } },
        },
      },
    },
  });
  const role = message?.project.members[0]?.role ?? null;

  if (!message) {
    throw new AuthError("That message was not found.", 404);
  }

  requireMessageReader(role);

  return {
    role: role!,
    project: {
      id: message.project.id,
      name: message.project.name,
      key: message.project.key,
      figmaUrl: message.project.figmaUrl,
      teamName: message.project.team?.name ?? null,
    },
    message: {
      id: message.id,
      title: message.title,
      body: message.body,
      createdAt: message.createdAt.toISOString(),
      author: { id: message.author.id, name: message.author.name },
      comments: message.comments.map((comment) => ({
        id: comment.id,
        body: comment.body,
        createdAt: comment.createdAt.toISOString(),
        author: { id: comment.author.id, name: comment.author.name },
      })),
    },
  };
}

export async function addMessageComment(db: PrismaClient, actor: Actor, messageId: string, input: MessageCommentInput) {
  const loaded = await getMessage(db, actor, messageId);
  requireMessagePoster(loaded.role);
  const comment = await db.messageComment.create({
    data: { messageId: loaded.message.id, authorId: actor.id, body: input.body },
    include: { author: personSelect },
  });

  return {
    id: comment.id,
    body: comment.body,
    createdAt: comment.createdAt.toISOString(),
    author: { id: comment.author.id, name: comment.author.name },
  };
}
