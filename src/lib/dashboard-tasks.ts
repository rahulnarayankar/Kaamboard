import type { PrismaClient } from "@/generated/prisma/client";
import type { requireCurrentUser } from "@/lib/auth";
import { isOverdue } from "@/lib/format";

type Actor = Awaited<ReturnType<typeof requireCurrentUser>>;

export const dashboardPageSize = 10;

export const dashboardSorts = ["work", "assignee", "reporter", "priority", "status", "resolution", "created", "updated"] as const;
export const dashboardGroups = ["team", "project", "status", "assignee"] as const;

export type DashboardSort = (typeof dashboardSorts)[number];
export type DashboardDir = "asc" | "desc";
export type DashboardGroup = (typeof dashboardGroups)[number];

export type DashboardTaskQuery = {
  page?: number;
  sort?: string;
  dir?: string;
  q?: string;
  teamId?: string;
  projectId?: string;
  status?: string;
  assigneeId?: string;
  priority?: string;
  group?: string;
};

type TaskRow = {
  id: string;
  number: number;
  title: string;
  type: string;
  priority: string;
  projectId: string;
  projectKey: string;
  projectName: string;
  teamId: string;
  teamName: string;
  assigneeId: string;
  assignee: string;
  reporter: string;
  status: string;
  category: string;
  statusPosition: number;
  resolution: string;
  dueAt: string | null;
  createdAt: string;
  updatedAt: string;
};

const priorityRank: Record<string, number> = { LOW: 1, MEDIUM: 2, HIGH: 3 };

export async function listDashboardTasks(db: PrismaClient, actor: Actor, input: DashboardTaskQuery = {}) {
  const requested = normalizeDashboardQuery(input);
  const membership = { workspaceId: actor.workspaceId, members: { some: { userId: actor.id } } };
  const [issues, memberProjects, memberPeople] = await Promise.all([
    db.issue.findMany({
      where: { project: membership },
      include: {
        status: { select: { name: true, category: true, position: true } },
        assignee: { select: { id: true, name: true } },
        reporter: { select: { name: true } },
        project: { select: { id: true, key: true, name: true, team: { select: { id: true, name: true } } } },
      },
    }),
    db.project.findMany({
      where: { ...membership, archivedAt: null },
      select: { id: true, name: true, team: { select: { id: true, name: true } } },
      orderBy: { name: "asc" },
    }),
    db.projectMember.findMany({
      where: { project: membership },
      select: { user: { select: { id: true, name: true } } },
    }),
  ]);
  const rows = issues.map(toTask);
  const projects = memberProjects.map((project) => ({ id: project.id, name: project.name }));
  const teams = uniqueTeams(memberProjects);
  const statuses = uniqueStatuses(rows);
  const assignees = uniquePeople(memberPeople);
  const projectId = projects.some((project) => project.id === requested.projectId) ? requested.projectId : "";
  const teamId = requested.teamId === "none" || teams.some((team) => team.id === requested.teamId) ? requested.teamId : "";
  const status = statuses.includes(requested.status) ? requested.status : "";
  const assigneeId =
    requested.assigneeId === "none" || assignees.some((person) => person.id === requested.assigneeId) ? requested.assigneeId : "";
  const priority = requested.priority === "LOW" || requested.priority === "MEDIUM" || requested.priority === "HIGH" ? requested.priority : "";
  const needle = requested.q.trim().toLowerCase();
  const filtered = rows.filter((row) => {
    if (teamId === "none" && row.teamId) {
      return false;
    }

    if (teamId && teamId !== "none" && row.teamId !== teamId) {
      return false;
    }

    if (projectId && row.projectId !== projectId) {
      return false;
    }

    if (status && row.status !== status) {
      return false;
    }

    if (assigneeId === "none" && row.assigneeId) {
      return false;
    }

    if (assigneeId && assigneeId !== "none" && row.assigneeId !== assigneeId) {
      return false;
    }

    if (priority && row.priority !== priority) {
      return false;
    }

    if (needle && !searchText(row).includes(needle)) {
      return false;
    }

    return true;
  });
  filtered.sort((left, right) => compareTasks(left, right, requested.sort, requested.dir, requested.group));
  const total = filtered.length;
  const pageCount = Math.max(1, Math.ceil(total / dashboardPageSize));
  const page = Math.min(Math.max(1, requested.page), pageCount);
  const tasks = filtered.slice((page - 1) * dashboardPageSize, page * dashboardPageSize).map((row) => ({
    id: row.id,
    number: row.number,
    title: row.title,
    type: row.type,
    priority: row.priority,
    projectId: row.projectId,
    projectKey: row.projectKey,
    projectName: row.projectName,
    teamName: row.teamName,
    assignee: row.assignee,
    reporter: row.reporter,
    status: row.status,
    category: row.category,
    resolution: row.resolution,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    group: requested.group ? groupLabel(row, requested.group) : "",
  }));

  return {
    tasks,
    total,
    hasWork: rows.length > 0,
    page,
    pageCount,
    sort: requested.sort,
    dir: requested.dir,
    q: requested.q,
    teamId,
    projectId,
    status,
    assigneeId,
    priority,
    group: requested.group,
    projects,
    teams,
    statuses,
    assignees,
    summary: {
      open: rows.filter((row) => row.category !== "DONE").length,
      overdue: rows.filter((row) => isOverdue(row.dueAt, row.category)).length,
    },
  };
}

function normalizeDashboardQuery(input: DashboardTaskQuery): {
  page: number;
  sort: DashboardSort;
  dir: DashboardDir;
  q: string;
  teamId: string;
  projectId: string;
  status: string;
  assigneeId: string;
  priority: string;
  group: DashboardGroup | "";
} {
  const sort = normalizeSort(input.sort);
  const dir: DashboardDir = input.dir === "asc" || input.dir === "desc" ? input.dir : sort === "created" || sort === "updated" ? "desc" : "asc";
  const group = dashboardGroups.includes(input.group as DashboardGroup) ? (input.group as DashboardGroup) : "";

  return {
    page: Number.isInteger(input.page) && (input.page ?? 0) > 0 ? (input.page as number) : 1,
    sort,
    dir,
    q: (input.q ?? "").slice(0, 80),
    teamId: input.teamId ?? "",
    projectId: input.projectId ?? "",
    status: input.status ?? "",
    assigneeId: input.assigneeId ?? "",
    priority: input.priority ?? "",
    group,
  };
}

function normalizeSort(value: string | undefined): DashboardSort {
  if (value === "id" || value === "task" || value === "project") {
    return "work";
  }

  if (value === "date") {
    return "created";
  }

  if (value === "owner" || value === "contributors") {
    return "assignee";
  }

  return dashboardSorts.includes(value as DashboardSort) ? (value as DashboardSort) : "updated";
}

function toTask(issue: {
  id: string;
  number: number;
  title: string;
  type: string;
  priority: string;
  dueAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  status: { name: string; category: string; position: number };
  assignee: { id: string; name: string } | null;
  reporter: { name: string };
  project: { id: string; key: string; name: string; team: { id: string; name: string } | null };
}): TaskRow {
  return {
    id: issue.id,
    number: issue.number,
    title: issue.title,
    type: issue.type,
    priority: issue.priority,
    projectId: issue.project.id,
    projectKey: issue.project.key,
    projectName: issue.project.name,
    teamId: issue.project.team?.id ?? "",
    teamName: issue.project.team?.name ?? "",
    assigneeId: issue.assignee?.id ?? "",
    assignee: issue.assignee?.name ?? "",
    reporter: issue.reporter.name,
    status: issue.status.name,
    category: issue.status.category,
    statusPosition: issue.status.position,
    resolution: issue.status.category === "DONE" ? "Done" : "Unresolved",
    dueAt: issue.dueAt ? issue.dueAt.toISOString().slice(0, 10) : null,
    createdAt: issue.createdAt.toISOString(),
    updatedAt: issue.updatedAt.toISOString(),
  };
}

function uniqueTeams(projects: { team: { id: string; name: string } | null }[]) {
  const teams = new Map<string, { id: string; name: string }>();

  for (const project of projects) {
    if (project.team) {
      teams.set(project.team.id, project.team);
    }
  }

  return [...teams.values()].sort((left, right) => left.name.localeCompare(right.name));
}

function uniqueStatuses(rows: TaskRow[]) {
  const positions = new Map<string, number>();

  for (const row of rows) {
    const current = positions.get(row.status);
    positions.set(row.status, current == null ? row.statusPosition : Math.min(current, row.statusPosition));
  }

  return [...positions.entries()]
    .sort((left, right) => left[1] - right[1] || left[0].localeCompare(right[0]))
    .map(([name]) => name);
}

function uniquePeople(members: { user: { id: string; name: string } }[]) {
  const people = new Map<string, string>();

  for (const member of members) {
    people.set(member.user.id, member.user.name);
  }

  return [...people.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((left, right) => left.name.localeCompare(right.name));
}

function searchText(row: TaskRow) {
  return [row.title, `${row.projectKey}-${row.number}`, row.projectName, row.teamName, row.assignee, row.reporter, row.status]
    .join(" ")
    .toLowerCase();
}

function groupLabel(row: TaskRow, group: DashboardGroup) {
  if (group === "team") {
    return row.teamName || "No team";
  }

  if (group === "project") {
    return row.projectName;
  }

  if (group === "status") {
    return row.status;
  }

  return row.assignee || "Unassigned";
}

function compareTasks(left: TaskRow, right: TaskRow, sort: DashboardSort, dir: DashboardDir, group: DashboardGroup | "") {
  if (group) {
    const grouped = groupLabel(left, group).localeCompare(groupLabel(right, group));

    if (grouped !== 0) {
      return grouped;
    }
  }

  const primary = compareBy(left, right, sort);
  const signed = dir === "desc" ? -primary : primary;

  if (signed !== 0) {
    return signed;
  }

  const updated = right.updatedAt.localeCompare(left.updatedAt);
  return updated !== 0 ? updated : right.number - left.number;
}

function compareBy(left: TaskRow, right: TaskRow, sort: DashboardSort) {
  if (sort === "work") {
    const key = left.projectKey.localeCompare(right.projectKey);
    return key !== 0 ? key : left.number - right.number;
  }

  if (sort === "assignee") {
    return (left.assignee || "Unassigned").localeCompare(right.assignee || "Unassigned");
  }

  if (sort === "reporter") {
    return left.reporter.localeCompare(right.reporter);
  }

  if (sort === "priority") {
    return (priorityRank[left.priority] ?? 0) - (priorityRank[right.priority] ?? 0);
  }

  if (sort === "status") {
    return left.statusPosition - right.statusPosition || left.status.localeCompare(right.status);
  }

  if (sort === "resolution") {
    return left.resolution.localeCompare(right.resolution);
  }

  if (sort === "created") {
    return left.createdAt.localeCompare(right.createdAt);
  }

  return left.updatedAt.localeCompare(right.updatedAt);
}
