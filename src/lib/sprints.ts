import type { PrismaClient } from "@/generated/prisma/client";
import { requireProjectRole, requireSprintEditor } from "@/lib/access";
import type { Actor } from "@/lib/auth";
import { AuthError, isUniqueViolation } from "@/lib/errors";
import type { CompleteSprintInput, CreateSprintInput } from "@/lib/validation";

function dateOnly(value: Date) {
  return value.toISOString().slice(0, 10);
}

function dateValue(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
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
  await requireProjectRole(db, actor, projectId);
  const sprints = await db.sprint.findMany({
    where: { projectId },
    orderBy: [{ state: "asc" }, { startsOn: "asc" }, { name: "asc" }],
  });

  return sprints.map(present);
}

export async function createSprint(db: PrismaClient, actor: Actor, projectId: string, input: CreateSprintInput) {
  requireSprintEditor(await requireProjectRole(db, actor, projectId));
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

  requireSprintEditor(await requireProjectRole(db, actor, sprint.projectId));

  if (sprint.state !== "PLANNED") {
    throw new AuthError("Only a planned sprint can be started.", 400);
  }

  try {
    const started = await db.$transaction(async (tx) => {
      const active = await tx.sprint.findFirst({
        where: { projectId: sprint.projectId, state: "ACTIVE" },
        select: { id: true },
      });

      if (active) {
        throw new AuthError("Finish the active sprint before starting another.", 400);
      }

      const updated = await tx.sprint.updateMany({
        where: { id: sprint.id, state: "PLANNED" },
        data: { state: "ACTIVE" },
      });

      if (updated.count === 0) {
        throw new AuthError("Only a planned sprint can be started.", 400);
      }

      return tx.sprint.findUniqueOrThrow({ where: { id: sprint.id } });
    });

    return present(started);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AuthError("Finish the active sprint before starting another.", 400);
    }

    throw error;
  }
}

export async function completeSprint(db: PrismaClient, actor: Actor, sprintId: string, input: CompleteSprintInput) {
  const sprint = await db.sprint.findUnique({ where: { id: sprintId } });

  if (!sprint) {
    throw new AuthError("That sprint was not found.", 404);
  }

  requireSprintEditor(await requireProjectRole(db, actor, sprint.projectId));

  if (sprint.state !== "ACTIVE") {
    throw new AuthError("Only the active sprint can be completed.", 400);
  }

  const unfinished = await db.issue.findMany({
    where: { sprintId: sprint.id, status: { category: { not: "DONE" } } },
    select: { id: true },
  });
  let nextSprintId: string | null = null;
  let destinationName = "Backlog";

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
