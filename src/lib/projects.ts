import type { PrismaClient } from "@/generated/prisma/client";
import type { requireCurrentUser } from "@/lib/auth";
import { AuthError, isUniqueViolation } from "@/lib/errors";
import {
  canCreateProject,
  canManageProjectMembers,
  canReadProject,
  type ProjectRole,
} from "@/lib/permissions";
import type { CreateProjectInput, ProjectMemberInput, UpdateProjectInput } from "@/lib/validation";

type Actor = Awaited<ReturnType<typeof requireCurrentUser>>;

function toProject(
  project: {
    id: string;
    name: string;
    key: string;
    description: string;
    figmaUrl?: string;
    archivedAt: Date | null;
    createdAt: Date;
    team?: { name: string } | null;
    members?: { role: ProjectRole; userId?: string; user?: { name: string } }[];
  },
  actorId?: string,
) {
  const mine = project.members?.find((member) => member.userId === actorId) ?? project.members?.[0];
  const owners = (project.members ?? [])
    .filter((member) => member.role === "OWNER" && member.user)
    .map((member) => member.user?.name ?? "")
    .filter(Boolean)
    .sort((left, right) => left.localeCompare(right));

  return {
    id: project.id,
    name: project.name,
    key: project.key,
    description: project.description,
    figmaUrl: project.figmaUrl ?? "",
    teamName: project.team?.name ?? null,
    archivedAt: project.archivedAt,
    createdAt: project.createdAt.toISOString(),
    role: mine?.role ?? null,
    owners,
  };
}

async function loadAccess(db: PrismaClient, actor: Actor, projectId: string) {
  const project = await db.project.findFirst({
    where: {
      id: projectId,
      workspaceId: actor.workspaceId,
      members: { some: { userId: actor.id } },
    },
    include: {
      team: { select: { id: true, name: true } },
      members: {
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { user: { name: "asc" } },
      },
    },
  });

  if (!project) {
    return null;
  }

  const mine = project.members.find((member) => member.userId === actor.id);

  if (!mine || !canReadProject(mine.role)) {
    return null;
  }

  return { project, role: mine.role };
}

async function keepAnOwner(
  db: PrismaClient,
  projectId: string,
  userId: string,
  nextRole: ProjectRole | null,
) {
  if (nextRole === "OWNER") {
    return;
  }

  const owners = await db.projectMember.count({
    where: { projectId, role: "OWNER", userId: { not: userId } },
  });

  if (owners === 0) {
    throw new AuthError("A project needs an owner.", 400);
  }
}

export async function listProjects(db: PrismaClient, actor: Actor) {
  const projects = await db.project.findMany({
    where: { workspaceId: actor.workspaceId, members: { some: { userId: actor.id } } },
    include: {
      team: { select: { name: true } },
      members: {
        select: { role: true, userId: true, user: { select: { name: true } } },
      },
    },
    orderBy: { name: "asc" },
  });

  return projects.map((project) => toProject(project, actor.id));
}

export async function createProject(db: PrismaClient, actor: Actor, input: CreateProjectInput) {
  if (!canCreateProject(actor.role)) {
    throw new AuthError("You cannot create a project.", 403);
  }

  try {
    const project = await db.project.create({
      data: {
        name: input.name,
        key: input.key,
        description: input.description ?? "",
        workspaceId: actor.workspaceId,
        members: { create: { userId: actor.id, role: "OWNER" } },
        statuses: {
          create: [
            { name: "To do", category: "TODO", position: 0 },
            { name: "In progress", category: "IN_PROGRESS", position: 1 },
            { name: "In Testing", category: "IN_TESTING", position: 2 },
            { name: "Completed", category: "DONE", position: 3 },
          ],
        },
      },
      include: { members: { where: { userId: actor.id }, select: { role: true } } },
    });

    return toProject(project, actor.id);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AuthError("That project key is already used.", 400);
    }

    throw error;
  }
}

export async function getProject(db: PrismaClient, actor: Actor, projectId: string) {
  const access = await loadAccess(db, actor, projectId);

  if (!access) {
    throw new AuthError("That project was not found.", 404);
  }

  const workspaceMembers = await db.membership.findMany({
    where: { workspaceId: actor.workspaceId },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { user: { name: "asc" } },
  });
  const memberIds = new Set(access.project.members.map((member) => member.userId));

  const [statuses, teams] = await Promise.all([
    db.status.findMany({
      where: { projectId },
      orderBy: { position: "asc" },
      include: { _count: { select: { issues: true } } },
    }),
    db.team.findMany({
      where: { workspaceId: actor.workspaceId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return {
    project: {
      id: access.project.id,
      name: access.project.name,
      key: access.project.key,
      description: access.project.description,
      figmaUrl: access.project.figmaUrl,
      teamId: access.project.teamId,
      archivedAt: access.project.archivedAt,
    },
    role: access.role,
    statuses: statuses.map((status) => ({
      id: status.id,
      name: status.name,
      category: status.category,
      issueCount: status._count.issues,
    })),
    teams,
    members: access.project.members.map((member) => ({
      id: member.user.id,
      name: member.user.name,
      email: member.user.email,
      role: member.role,
    })),
    candidates: workspaceMembers
      .filter((membership) => !memberIds.has(membership.user.id))
      .map((membership) => ({
        id: membership.user.id,
        name: membership.user.name,
        email: membership.user.email,
      })),
  };
}

export async function updateProject(
  db: PrismaClient,
  actor: Actor,
  projectId: string,
  input: UpdateProjectInput,
) {
  const access = await loadAccess(db, actor, projectId);

  if (!access) {
    throw new AuthError("That project was not found.", 404);
  }

  if (!canManageProjectMembers(access.role)) {
    throw new AuthError("You cannot change this project.", 403);
  }

  if (input.teamId) {
    const team = await db.team.findFirst({
      where: { id: input.teamId, workspaceId: actor.workspaceId },
      select: { id: true },
    });

    if (!team) {
      throw new AuthError("Choose a team from this workspace.", 400);
    }
  }

  const project = await db.project.update({
    where: { id: projectId },
    data: {
      name: input.name,
      description: input.description,
      figmaUrl: input.figmaUrl,
      teamId: input.teamId === undefined ? undefined : input.teamId || null,
      archivedAt:
        input.archived === undefined ? undefined : input.archived ? new Date() : null,
    },
  });

  return {
    id: project.id,
    name: project.name,
    key: project.key,
    description: project.description,
    figmaUrl: project.figmaUrl,
    teamId: project.teamId,
    archivedAt: project.archivedAt,
  };
}

export async function addProjectMember(
  db: PrismaClient,
  actor: Actor,
  projectId: string,
  input: ProjectMemberInput,
) {
  const access = await loadAccess(db, actor, projectId);

  if (!access) {
    throw new AuthError("That project was not found.", 404);
  }

  if (!canManageProjectMembers(access.role)) {
    throw new AuthError("You cannot change project members.", 403);
  }

  const workspaceMember = await db.membership.findUnique({
    where: { userId_workspaceId: { userId: input.userId, workspaceId: actor.workspaceId } },
  });

  if (!workspaceMember) {
    throw new AuthError("That person is not in this workspace.", 400);
  }

  const existing = access.project.members.find((member) => member.userId === input.userId);

  if (existing) {
    await keepAnOwner(db, projectId, input.userId, input.role);
    await db.projectMember.update({
      where: { projectId_userId: { projectId, userId: input.userId } },
      data: { role: input.role },
    });
    return;
  }

  await db.projectMember.create({
    data: { projectId, userId: input.userId, role: input.role },
  });
}

export async function removeProjectMember(
  db: PrismaClient,
  actor: Actor,
  projectId: string,
  userId: string,
) {
  const access = await loadAccess(db, actor, projectId);

  if (!access) {
    throw new AuthError("That project was not found.", 404);
  }

  if (!canManageProjectMembers(access.role)) {
    throw new AuthError("You cannot change project members.", 403);
  }

  const existing = access.project.members.find((member) => member.userId === userId);

  if (!existing) {
    throw new AuthError("That person is not on this project.", 404);
  }

  await keepAnOwner(db, projectId, userId, null);
  await db.projectMember.delete({
    where: { projectId_userId: { projectId, userId } },
  });
}
