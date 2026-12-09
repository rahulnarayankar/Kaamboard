import type { PrismaClient } from "@/generated/prisma/client";
import type { requireCurrentUser } from "@/lib/auth";
import { AuthError } from "@/lib/errors";
import { canCreateTeam, canViewWorkspace } from "@/lib/permissions";
import type { CreateTeamInput } from "@/lib/validation";

type Actor = Awaited<ReturnType<typeof requireCurrentUser>>;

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
  const existing = await db.team.findFirst({
    where: { workspaceId: actor.workspaceId, name: { equals: name, mode: "insensitive" } },
    select: { id: true },
  });

  if (existing) {
    throw new AuthError("A team with that name already exists.", 400);
  }

  const requested = [...new Set([actor.id, ...(input.memberIds ?? [])])];
  const people = await db.membership.findMany({
    where: { workspaceId: actor.workspaceId, userId: { in: requested } },
    select: { userId: true },
  });

  if (people.length !== requested.length) {
    throw new AuthError("Choose people from this workspace.", 400);
  }

  const team = await db.team.create({
    data: {
      name,
      workspaceId: actor.workspaceId,
      createdById: actor.id,
      members: { create: people.map((person) => ({ userId: person.userId })) },
    },
    select: { id: true, name: true },
  });

  return team;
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
