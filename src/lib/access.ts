import type { PrismaClient } from "@/generated/prisma/client";
import type { Actor } from "@/lib/auth";
import { AuthError } from "@/lib/errors";
import {
  canEditIssues,
  canManageProjectMembers,
  canPostMessages,
  canReadMessages,
  canReadProject,
  projectCapabilities,
  type ProjectCapabilities,
  type ProjectRole,
} from "@/lib/permissions";

/** Membership-scoped project filter used across loaders. */
export function projectMemberWhere(actor: Actor, projectId: string) {
  return {
    id: projectId,
    workspaceId: actor.workspaceId,
    members: { some: { userId: actor.id } },
  };
}

/** Membership-scoped issue/project nest filter. */
export function visibleProjectWhere(actor: Actor) {
  return {
    workspaceId: actor.workspaceId,
    members: { some: { userId: actor.id } },
  };
}

export async function requireProjectRole(
  db: PrismaClient,
  actor: Actor,
  projectId: string,
): Promise<ProjectRole> {
  const member = await db.projectMember.findFirst({
    where: {
      projectId,
      userId: actor.id,
      project: { workspaceId: actor.workspaceId },
    },
    select: { role: true },
  });

  if (!member || !canReadProject(member.role)) {
    throw new AuthError("That project was not found.", 404);
  }

  return member.role;
}

export async function requireProjectAccess(
  db: PrismaClient,
  actor: Actor,
  projectId: string,
): Promise<{ role: ProjectRole; capabilities: ProjectCapabilities }> {
  const role = await requireProjectRole(db, actor, projectId);
  return { role, capabilities: projectCapabilities(role) };
}

export function requireIssueEditor(role: ProjectRole) {
  if (!canEditIssues(role)) {
    throw new AuthError("You cannot change issues in this project.", 403);
  }
}

export function requireSprintEditor(role: ProjectRole) {
  if (!canEditIssues(role)) {
    throw new AuthError("You cannot change sprints in this project.", 403);
  }
}

export function requireMessagePoster(role: ProjectRole) {
  if (!canPostMessages(role)) {
    throw new AuthError("You cannot post messages in this project.", 403);
  }
}

export function requireMessageReader(role: ProjectRole | null) {
  if (!canReadMessages(role)) {
    throw new AuthError("That message was not found.", 404);
  }
}

export function requireProjectManager(role: ProjectRole | null) {
  if (!canManageProjectMembers(role)) {
    throw new AuthError("You cannot change this project's workflow.", 403);
  }
}

export async function assertProjectAssignee(
  db: PrismaClient,
  projectId: string,
  userId: string | null | undefined,
) {
  if (!userId) {
    return;
  }

  const member = await db.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
  });

  if (!member) {
    throw new AuthError("The assignee must be a member of this project.", 400);
  }
}
