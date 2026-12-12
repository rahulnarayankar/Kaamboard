import type { PrismaClient } from "@/generated/prisma/client";
import type { Actor } from "@/lib/auth";
import { activitySentence } from "@/lib/activity";
import { formatDay, formatWhen } from "@/lib/format";
import { canCreateProject, canInvite } from "@/lib/permissions";
import { listWorkspaceMembers } from "@/lib/workspace";

const memberProjects = (actor: Actor) => ({
  workspaceId: actor.workspaceId,
  archivedAt: null,
  members: { some: { userId: actor.id } },
});

function dueInfo(dueAt: Date | null) {
  if (!dueAt) {
    return { due: "No due date", dueKind: "none" as const };
  }

  const day = dueAt.toISOString().slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);

  if (day < today) {
    return { due: `Overdue · ${formatDay(day)}`, dueKind: "overdue" as const };
  }

  if (day === today) {
    return { due: "Due today", dueKind: "today" as const };
  }

  return { due: `Due ${formatDay(day)}`, dueKind: "later" as const };
}

export async function loadDashboardHome(db: PrismaClient, actor: Actor, tasks: string | undefined) {
  const mode = tasks === "updated" || tasks === "open" ? tasks : "mine";
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const openIssue = {
    project: memberProjects(actor),
    status: { category: { not: "DONE" as const } },
    ...(mode === "open" ? {} : { assigneeId: actor.id }),
  };
  const assignedOpen = {
    project: memberProjects(actor),
    status: { category: { not: "DONE" as const } },
    assigneeId: actor.id,
  };
  const [issues, projects, activities, people, counts, assignedCount, overdueCount, openCount] = await Promise.all([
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
          project: memberProjects(actor),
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
    db.issue.count({ where: assignedOpen }),
    db.issue.count({ where: { ...assignedOpen, dueAt: { lt: todayStart } } }),
    db.issue.count({
      where: { project: memberProjects(actor), status: { category: { not: "DONE" } } },
    }),
  ]);
  const openByProject = new Map(counts.map((row) => [row.projectId, row._count._all]));

  return {
    mode,
    canCreateProject: canCreateProject(actor.role),
    canInvite: canInvite(actor.role),
    summary: {
      assigned: assignedCount,
      overdue: overdueCount,
      open: openCount,
      projects: projects.length,
    },
    tasks: issues.map((issue) => {
      const info = dueInfo(issue.dueAt);

      return {
        id: issue.id,
        number: issue.number,
        title: issue.title,
        projectId: issue.project.id,
        projectKey: issue.project.key,
        projectName: issue.project.name,
        due: info.due,
        dueKind: info.dueKind,
      };
    }),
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
