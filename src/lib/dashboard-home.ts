import type { PrismaClient } from "@/generated/prisma/client";
import type { requireCurrentUser } from "@/lib/auth";
import { activitySentence } from "@/lib/activity";
import { formatDay, formatWhen } from "@/lib/format";
import { canCreateProject, canInvite } from "@/lib/permissions";
import { listWorkspaceMembers } from "@/lib/workspace";

type Actor = Awaited<ReturnType<typeof requireCurrentUser>>;

const memberProjects = (actor: Actor) => ({
  workspaceId: actor.workspaceId,
  archivedAt: null,
  members: { some: { userId: actor.id } },
});

function dueLabel(dueAt: Date | null) {
  if (!dueAt) {
    return "No due date";
  }

  const day = dueAt.toISOString().slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);

  if (day < today) {
    return `Overdue · ${formatDay(day)}`;
  }

  if (day === today) {
    return "Due today";
  }

  return `Due ${formatDay(day)}`;
}

export async function loadDashboardHome(db: PrismaClient, actor: Actor, tasks: string | undefined) {
  const mode = tasks === "updated" || tasks === "open" ? tasks : "mine";
  const openIssue = {
    project: memberProjects(actor),
    status: { category: { not: "DONE" as const } },
    ...(mode === "open" ? {} : { assigneeId: actor.id }),
  };
  const [issues, projects, activities, people, counts] = await Promise.all([
    db.issue.findMany({
      where: openIssue,
      include: { project: { select: { id: true, name: true, key: true } } },
      orderBy:
        mode === "updated"
          ? { updatedAt: "desc" }
          : [{ dueAt: { sort: "asc", nulls: "last" } }, { updatedAt: "desc" }],
      take: 6,
    }),
    db.project.findMany({
      where: memberProjects(actor),
      select: { id: true, name: true, key: true, description: true },
      orderBy: { name: "asc" },
    }),
    db.activity.findMany({
      where: {
        issue: {
          project: { workspaceId: actor.workspaceId, members: { some: { userId: actor.id } } },
        },
      },
      include: {
        actor: { select: { name: true } },
        issue: {
          select: {
            number: true,
            title: true,
            project: { select: { id: true, key: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    listWorkspaceMembers(db, actor),
    db.issue.groupBy({
      by: ["projectId"],
      where: { project: memberProjects(actor), status: { category: { not: "DONE" } } },
      _count: { _all: true },
    }),
  ]);
  const openByProject = new Map(counts.map((row) => [row.projectId, row._count._all]));

  return {
    mode,
    canCreateProject: canCreateProject(actor.role),
    canInvite: canInvite(actor.role),
    tasks: issues.map((issue) => ({
      id: issue.id,
      number: issue.number,
      title: issue.title,
      projectId: issue.project.id,
      projectKey: issue.project.key,
      projectName: issue.project.name,
      due: dueLabel(issue.dueAt),
    })),
    projects: projects.map((project) => ({
      id: project.id,
      name: project.name,
      key: project.key,
      description: project.description,
      openCount: openByProject.get(project.id) ?? 0,
    })),
    activity: activities.map((entry) => ({
      id: entry.id,
      actor: entry.actor.name,
      sentence: activitySentence(entry.field, entry.oldValue, entry.newValue),
      when: formatWhen(entry.createdAt.toISOString()),
      issueTitle: entry.issue.title,
      href: `/projects/${entry.issue.project.id}/issues/${entry.issue.number}`,
      label: `${entry.issue.project.key}-${entry.issue.number}`,
    })),
    people: people.slice(0, 6).map((person) => ({
      id: person.id,
      name: person.name,
      email: person.email,
    })),
    peopleCount: people.length,
  };
}
