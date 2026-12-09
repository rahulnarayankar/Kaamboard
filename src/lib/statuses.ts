import type { PrismaClient } from "@/generated/prisma/client";
import type { requireCurrentUser } from "@/lib/auth";
import { AuthError } from "@/lib/errors";
import { canManageProjectMembers } from "@/lib/permissions";
import type { CreateStatusInput, DeleteStatusInput, UpdateStatusInput } from "@/lib/validation";

type Actor = Awaited<ReturnType<typeof requireCurrentUser>>;

const statusLimit = 8;

export function workflowCategories(categories: string[]) {
  return {
    hasTodo: categories.includes("TODO"),
    hasDone: categories.includes("DONE"),
  };
}

async function ownedProject(db: PrismaClient, actor: Actor, projectId: string) {
  const project = await db.project.findFirst({
    where: {
      id: projectId,
      workspaceId: actor.workspaceId,
      members: { some: { userId: actor.id } },
    },
    select: { id: true, members: { where: { userId: actor.id }, select: { role: true } } },
  });

  if (!project) {
    throw new AuthError("That project was not found.", 404);
  }

  if (!canManageProjectMembers(project.members[0]?.role ?? null)) {
    throw new AuthError("You cannot change this project's workflow.", 403);
  }

  return project;
}

async function projectStatuses(db: PrismaClient, projectId: string) {
  return db.status.findMany({
    where: { projectId },
    orderBy: { position: "asc" },
  });
}

function sameName(left: string, right: string) {
  return left.toLocaleLowerCase() === right.toLocaleLowerCase();
}

function requireEnds(categories: string[]) {
  const ends = workflowCategories(categories);

  if (!ends.hasTodo) {
    throw new AuthError("Keep a To do status. New work needs a place to start.", 400);
  }

  if (!ends.hasDone) {
    throw new AuthError("Keep a Done status. Finished work needs a place to land.", 400);
  }
}

export async function createStatus(db: PrismaClient, actor: Actor, projectId: string, input: CreateStatusInput) {
  await ownedProject(db, actor, projectId);
  const statuses = await projectStatuses(db, projectId);

  if (statuses.length >= statusLimit) {
    throw new AuthError("A project can have up to 8 statuses.", 400);
  }

  if (statuses.some((status) => sameName(status.name, input.name))) {
    throw new AuthError("That status name is already used.", 400);
  }

  const position = statuses.reduce((max, status) => Math.max(max, status.position), -1) + 1;

  return db.status.create({
    data: {
      projectId,
      name: input.name,
      category: input.category,
      position,
    },
    select: { id: true, name: true, category: true, position: true },
  });
}

export async function updateStatus(
  db: PrismaClient,
  actor: Actor,
  projectId: string,
  statusId: string,
  input: UpdateStatusInput,
) {
  await ownedProject(db, actor, projectId);
  const statuses = await projectStatuses(db, projectId);
  const current = statuses.find((status) => status.id === statusId);

  if (!current) {
    throw new AuthError("That status was not found.", 404);
  }

  if ("direction" in input) {
    const index = statuses.findIndex((status) => status.id === statusId);
    const swap = statuses[input.direction === "up" ? index - 1 : index + 1];

    if (!swap) {
      return { id: current.id, name: current.name, category: current.category, position: current.position };
    }

    await db.$transaction([
      db.status.update({ where: { id: current.id }, data: { position: -1 } }),
      db.status.update({ where: { id: swap.id }, data: { position: current.position } }),
      db.status.update({ where: { id: current.id }, data: { position: swap.position } }),
    ]);

    return { id: current.id, name: current.name, category: current.category, position: swap.position };
  }

  if (statuses.some((status) => status.id !== statusId && sameName(status.name, input.name))) {
    throw new AuthError("That status name is already used.", 400);
  }

  requireEnds(
    statuses.map((status) => (status.id === statusId ? input.category : status.category)),
  );

  return db.status.update({
    where: { id: statusId },
    data: { name: input.name, category: input.category },
    select: { id: true, name: true, category: true, position: true },
  });
}

export async function deleteStatus(
  db: PrismaClient,
  actor: Actor,
  projectId: string,
  statusId: string,
  input: DeleteStatusInput,
) {
  await ownedProject(db, actor, projectId);
  const statuses = await projectStatuses(db, projectId);
  const current = statuses.find((status) => status.id === statusId);

  if (!current) {
    throw new AuthError("That status was not found.", 404);
  }

  const remaining = statuses.filter((status) => status.id !== statusId);
  requireEnds(remaining.map((status) => status.category));

  const destination = input.moveToId ? remaining.find((status) => status.id === input.moveToId) : null;
  const issueCount = await db.issue.count({ where: { statusId } });

  if (issueCount > 0 && !destination) {
    throw new AuthError("Choose another status for the issues in this column.", 400);
  }

  await db.$transaction(async (tx) => {
    if (destination && issueCount > 0) {
      const moving = await tx.issue.findMany({ where: { statusId }, select: { id: true } });
      await tx.issue.updateMany({
        where: { statusId },
        data: { statusId: destination.id, statusChangedAt: new Date() },
      });
      if (moving.length > 0) {
        await tx.activity.createMany({
          data: moving.map((issue) => ({
            issueId: issue.id,
            actorId: actor.id,
            field: "Status",
            oldValue: current.name,
            newValue: destination.name,
          })),
        });
      }
    }

    await tx.status.delete({ where: { id: statusId } });
    const rest = await tx.status.findMany({ where: { projectId }, orderBy: { position: "asc" } });

    for (const [index, status] of rest.entries()) {
      await tx.status.update({ where: { id: status.id }, data: { position: -(index + 1) } });
    }

    for (const [index, status] of rest.entries()) {
      await tx.status.update({ where: { id: status.id }, data: { position: index } });
    }
  });
}
