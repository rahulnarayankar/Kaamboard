import type { PrismaClient } from "@/generated/prisma/client";
import type { Actor } from "@/lib/auth";
import { AuthError, isUniqueViolation } from "@/lib/errors";
import { canCreateTeam, canViewWorkspace } from "@/lib/permissions";
import type { CreateTeamInput } from "@/lib/validation";

/**
 * Teams group people for chat and can tag projects (Project.teamId).
 * Joining a team does not grant project access — only ProjectMember does.
 * Dashboard ?team= filters issues by that project tag.
 */
function requireMember(actor: Actor) {
  if (!canViewWorkspace(actor.role)) {
    throw new AuthError("Sign in to continue.", 401);
  }
}

export async function listTeams(db: PrismaClient, actor: Actor) {
  requireMember(actor);
  const teams = await db.team.findMany({
    where: { workspaceId: actor.workspaceId },
    include: {
      members: {
        include: { user: { select: { id: true, name: true } } },
        orderBy: { user: { name: "asc" } },
      },
    },
    orderBy: { name: "asc" },
  });

  return teams.map((team) => ({
    id: team.id,
    name: team.name,
    canDelete: actor.role === "OWNER" || team.createdById === actor.id,
    members: team.members.map((member) => ({ id: member.user.id, name: member.user.name })),
  }));
}

export async function createTeam(db: PrismaClient, actor: Actor, input: CreateTeamInput) {
  requireMember(actor);

  if (!canCreateTeam(actor.role)) {
    throw new AuthError("You cannot create a team.", 403);
  }

  const name = input.name.trim();
  const requested = [...new Set([actor.id, ...(input.memberIds ?? [])])];
  const people = await db.membership.findMany({
    where: { workspaceId: actor.workspaceId, userId: { in: requested } },
    select: { userId: true },
  });

  if (people.length !== requested.length) {
    throw new AuthError("Choose people from this workspace.", 400);
  }

  try {
    const team = await db.team.create({
      data: {
        name,
        workspaceId: actor.workspaceId,
        createdById: actor.id,
        members: { create: people.map((person) => ({ userId: person.userId })) },
      },
      select: { id: true, name: true },
    });
    const room = await db.chatRoom.upsert({
      where: { key: `team:${team.id}` },
      create: {
        key: `team:${team.id}`,
        kind: "TEAM",
        workspaceId: actor.workspaceId,
        teamId: team.id,
      },
      update: {},
      select: { id: true },
    });

    return { id: team.id, name: team.name, roomId: room.id };
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AuthError("A team with that name already exists.", 400);
    }

    throw error;
  }
}

export async function deleteTeam(db: PrismaClient, actor: Actor, teamId: string) {
  requireMember(actor);
  const team = await db.team.findFirst({
    where: { id: teamId, workspaceId: actor.workspaceId },
    select: { id: true, createdById: true },
  });

  if (!team) {
    throw new AuthError("That team was not found.", 404);
  }

  if (actor.role !== "OWNER" && team.createdById !== actor.id) {
    throw new AuthError("You cannot delete this team.", 403);
  }

  await db.team.delete({ where: { id: team.id } });
}
