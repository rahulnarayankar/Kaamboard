import type { PrismaClient } from "@/generated/prisma/client";
import type { requireCurrentUser } from "@/lib/auth";
import { AuthError } from "@/lib/errors";
import { canEditIssues, canReadProject, type ProjectRole } from "@/lib/permissions";
import type { CompleteSprintInput, CreateSprintInput } from "@/lib/validation";

type Actor = Awaited<ReturnType<typeof requireCurrentUser>>;

function dateOnly(value: Date) {
  return value.toISOString().slice(0, 10);
}

function dateValue(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

async function projectRole(db: PrismaClient, actor: Actor, projectId: string) {
  const project = await db.project.findFirst({
    where: { id: projectId, workspaceId: actor.workspaceId, members: { some: { userId: actor.id } } },
    include: { members: { where: { userId: actor.id }, select: { role: true } } },
  });
  const role = project?.members[0]?.role ?? null;

  if (!project || !canReadProject(role)) {
    throw new AuthError("That project was not found.", 404);
  }

  return role as ProjectRole;
}

function requireEditor(role: ProjectRole) {
  if (!canEditIssues(role)) {
    throw new AuthError("You cannot change sprints in this project.", 403);
  }
}

function present(sprint: {
  id: string;
  name: string;
  goal: string;
  startsOn: Date;
  endsOn: Date;
  state: "PLANNED" | "ACTIVE" | "COMPLETED";
  projectId: string;
}) {
  return {
    id: sprint.id,
    name: sprint.name,
    goal: sprint.goal,
    startsOn: dateOnly(sprint.startsOn),
    endsOn: dateOnly(sprint.endsOn),
    state: sprint.state,
    projectId: sprint.projectId,
  };
}

export async function listSprints(db: PrismaClient, actor: Actor, projectId: string) {
  await projectRole(db, actor, projectId);
  const sprints = await db.sprint.findMany({
    where: { projectId },
    orderBy: [{ state: "asc" }, { startsOn: "asc" }, { name: "asc" }],
  });

  return sprints.map(present);
}

export async function createSprint(db: PrismaClient, actor: Actor, projectId: string, input: CreateSprintInput) {
  requireEditor(await projectRole(db, actor, projectId));
  const sprint = await db.sprint.create({
    data: {
      projectId,
      name: input.name,
      goal: input.goal ?? "",
      startsOn: dateValue(input.startsOn),
      endsOn: dateValue(input.endsOn),
    },
  });

  return present(sprint);
}

export async function startSprint(db: PrismaClient, actor: Actor, sprintId: string) {
  const sprint = await db.sprint.findUnique({ where: { id: sprintId } });

  if (!sprint) {
    throw new AuthError("That sprint was not found.", 404);
  }

  requireEditor(await projectRole(db, actor, sprint.projectId));

  if (sprint.state !== "PLANNED") {
    throw new AuthError("Only a planned sprint can be started.", 400);
  }

  const active = await db.sprint.findFirst({ where: { projectId: sprint.projectId, state: "ACTIVE" } });

  if (active) {
    throw new AuthError("Finish the active sprint before starting another.", 400);
  }

  const started = await db.sprint.update({ where: { id: sprint.id }, data: { state: "ACTIVE" } });
  return present(started);
}

export async function completeSprint(db: PrismaClient, actor: Actor, sprintId: string, input: CompleteSprintInput) {
  const sprint = await db.sprint.findUnique({ where: { id: sprintId } });

  if (!sprint) {
    throw new AuthError("That sprint was not found.", 404);
  }

  requireEditor(await projectRole(db, actor, sprint.projectId));

  if (sprint.state !== "ACTIVE") {
    throw new AuthError("Only the active sprint can be completed.", 400);
  }

  const unfinished = await db.issue.findMany({
    where: { sprintId: sprint.id, status: { category: { not: "DONE" } } },
    select: { id: true },
  });
  let nextSprintId: string | null = null;
  let destinationName = "None";

  if (unfinished.length > 0 && input.destination !== "backlog") {
    const next = await db.sprint.findFirst({
      where: { id: input.destination, projectId: sprint.projectId, state: "PLANNED" },
    });

    if (!next) {
      throw new AuthError("Choose the backlog or a planned sprint.", 400);
    }

    nextSprintId = next.id;
    destinationName = next.name;
  }

  await db.$transaction(async (tx) => {
    if (unfinished.length > 0) {
      await tx.issue.updateMany({
        where: { id: { in: unfinished.map((issue) => issue.id) } },
        data: { sprintId: nextSprintId },
      });
      await tx.activity.createMany({
        data: unfinished.map((issue) => ({
          issueId: issue.id,
          actorId: actor.id,
          field: "Sprint",
          oldValue: sprint.name,
          newValue: destinationName,
        })),
      });
    }

    await tx.sprint.update({ where: { id: sprint.id }, data: { state: "COMPLETED" } });
  });

  const remaining = await db.issue.count({ where: { sprintId: sprint.id } });

  return { id: sprint.id, state: "COMPLETED" as const, kept: remaining, moved: unfinished.length };
}
