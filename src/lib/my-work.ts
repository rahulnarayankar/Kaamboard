import type { PrismaClient } from "@/generated/prisma/client";
import type { requireCurrentUser } from "@/lib/auth";

type Actor = Awaited<ReturnType<typeof requireCurrentUser>>;

function dateOnly(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : null;
}

function shiftDate(iso: string, days: number) {
  const date = new Date(`${iso}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const groups = [
  { id: "overdue", title: "Overdue" },
  { id: "today", title: "Today" },
  { id: "week", title: "This week" },
  { id: "later", title: "Later" },
  { id: "none", title: "No due date" },
  { id: "done", title: "Completed" },
] as const;

type Card = {
  id: string;
  number: number;
  title: string;
  dueAt: string | null;
  status: string;
  done: boolean;
  projectId: string;
  projectKey: string;
  projectName: string;
};

export async function listMyWork(db: PrismaClient, actor: Actor) {
  const today = new Date().toISOString().slice(0, 10);
  const weekEnd = shiftDate(today, 7);
  const issues = await db.issue.findMany({
    where: {
      assigneeId: actor.id,
      project: { workspaceId: actor.workspaceId, members: { some: { userId: actor.id } } },
    },
    include: {
      status: { select: { name: true, category: true } },
      project: { select: { id: true, key: true, name: true } },
    },
    orderBy: [{ dueAt: "asc" }, { number: "asc" }],
  });
  const buckets = new Map<string, Card[]>(groups.map((group) => [group.id, []]));
  const presented = issues.map((issue) => ({
    id: issue.id,
    number: issue.number,
    title: issue.title,
    dueAt: dateOnly(issue.dueAt),
    status: issue.status.name,
    done: issue.status.category === "DONE",
    projectId: issue.project.id,
    projectKey: issue.project.key,
    projectName: issue.project.name,
  }));

  for (const issue of presented) {
    if (issue.done) {
      buckets.get("done")?.push(issue);
      continue;
    }

    if (!issue.dueAt) {
      buckets.get("none")?.push(issue);
      continue;
    }

    if (issue.dueAt < today) {
      buckets.get("overdue")?.push(issue);
    } else if (issue.dueAt === today) {
      buckets.get("today")?.push(issue);
    } else if (issue.dueAt <= weekEnd) {
      buckets.get("week")?.push(issue);
    } else {
      buckets.get("later")?.push(issue);
    }
  }

  return groups
    .map((group) => ({ ...group, issues: buckets.get(group.id) ?? [] }))
    .filter((group) => group.issues.length > 0);
}
