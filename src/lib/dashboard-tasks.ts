import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type { Actor } from "@/lib/auth";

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

type TaskSqlRow = {
  id: string;
  number: number;
  title: string;
  type: string;
  priority: string;
  projectId: string;
  projectKey: string;
  projectName: string;
  teamName: string;
  assignee: string;
  reporter: string;
  status: string;
  category: string;
  resolution: string;
  createdAt: Date;
  updatedAt: Date;
  groupLabel: string;
};

type CountSqlRow = {
  total: bigint | number;
  open: bigint | number;
  overdue: bigint | number;
};

type ExistsSqlRow = { present: boolean };

export async function listDashboardTasks(db: PrismaClient, actor: Actor, input: DashboardTaskQuery = {}) {
  const requested = normalizeDashboardQuery(input);
  const membership = {
    workspaceId: actor.workspaceId,
    archivedAt: null as null,
    members: { some: { userId: actor.id } },
  };

  const [memberProjects, memberPeople, workspaceTeams, statusRows, hasWorkRows] = await Promise.all([
    db.project.findMany({
      where: membership,
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    db.projectMember.findMany({
      where: { project: membership },
      select: { user: { select: { id: true, name: true } } },
    }),
    db.team.findMany({
      where: { workspaceId: actor.workspaceId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    db.$queryRaw<{ name: string }[]>`
      SELECT DISTINCT status.name
      FROM "Status" status
      JOIN "Project" project ON project.id = status."projectId"
      JOIN "ProjectMember" member ON member."projectId" = project.id
      WHERE project."workspaceId" = ${actor.workspaceId}
        AND project."archivedAt" IS NULL
        AND member."userId" = ${actor.id}
      ORDER BY status.name ASC
    `,
    db.$queryRaw<ExistsSqlRow[]>`
      SELECT EXISTS (
        SELECT 1
        FROM "Issue" issue
        JOIN "Project" project ON project.id = issue."projectId"
        JOIN "ProjectMember" member ON member."projectId" = project.id
        WHERE project."workspaceId" = ${actor.workspaceId}
          AND project."archivedAt" IS NULL
          AND member."userId" = ${actor.id}
      ) AS present
    `,
  ]);

  const projects = memberProjects;
  const teams = workspaceTeams;
  const statuses = statusRows.map((row) => row.name);
  const assignees = uniquePeople(memberPeople);
  const hasWork = Boolean(hasWorkRows[0]?.present);

  const projectId = projects.some((project) => project.id === requested.projectId) ? requested.projectId : "";
  const knownTeam =
    requested.teamId === "none"
      ? { id: "none", name: "" }
      : teams.find((team) => team.id === requested.teamId) ?? null;
  const teamId = knownTeam ? requested.teamId : "";
  const filterTeamName = knownTeam && knownTeam.id !== "none" ? knownTeam.name : "";
  const status = statuses.includes(requested.status) ? requested.status : "";
  const assigneeId =
    requested.assigneeId === "none" || assignees.some((person) => person.id === requested.assigneeId)
      ? requested.assigneeId
      : "";
  const priority =
    requested.priority === "LOW" || requested.priority === "MEDIUM" || requested.priority === "HIGH"
      ? requested.priority
      : "";

  const filters = buildIssueFilters({
    actorId: actor.id,
    workspaceId: actor.workspaceId,
    teamId,
    projectId,
    status,
    assigneeId,
    priority,
    q: requested.q,
  });
  const orderSql = buildOrderSql(requested.sort, requested.dir, requested.group);

  const countRows = await db.$queryRaw<CountSqlRow[]>`
    SELECT
      COUNT(*)::bigint AS total,
      COUNT(*) FILTER (WHERE status.category <> 'DONE')::bigint AS open,
      COUNT(*) FILTER (
        WHERE status.category <> 'DONE'
          AND issue."dueAt" IS NOT NULL
          AND issue."dueAt"::date < CURRENT_DATE
      )::bigint AS overdue
    FROM "Issue" issue
    JOIN "Project" project ON project.id = issue."projectId"
    JOIN "Status" status ON status.id = issue."statusId"
    LEFT JOIN "Team" team ON team.id = project."teamId"
    LEFT JOIN "User" assignee ON assignee.id = issue."assigneeId"
    JOIN "User" reporter ON reporter.id = issue."reporterId"
    WHERE ${filters}
  `;

  const total = Number(countRows[0]?.total ?? 0);
  const pageCount = Math.max(1, Math.ceil(total / dashboardPageSize));
  const page = Math.min(Math.max(1, requested.page), pageCount);
  const offset = (page - 1) * dashboardPageSize;

  const tasksSource =
    total === 0
      ? []
      : await db.$queryRaw<TaskSqlRow[]>`
          SELECT
            issue.id,
            issue.number,
            issue.title,
            issue.type::text AS type,
            issue.priority::text AS priority,
            project.id AS "projectId",
            project.key AS "projectKey",
            project.name AS "projectName",
            COALESCE(team.name, '') AS "teamName",
            COALESCE(assignee.name, '') AS assignee,
            reporter.name AS reporter,
            status.name AS status,
            status.category::text AS category,
            CASE WHEN status.category = 'DONE' THEN 'Done' ELSE 'Unresolved' END AS resolution,
            issue."createdAt" AS "createdAt",
            issue."updatedAt" AS "updatedAt",
            ${groupLabelSql(requested.group)} AS "groupLabel"
          FROM "Issue" issue
          JOIN "Project" project ON project.id = issue."projectId"
          JOIN "Status" status ON status.id = issue."statusId"
          LEFT JOIN "Team" team ON team.id = project."teamId"
          LEFT JOIN "User" assignee ON assignee.id = issue."assigneeId"
          JOIN "User" reporter ON reporter.id = issue."reporterId"
          WHERE ${filters}
          ORDER BY ${orderSql}
          LIMIT ${dashboardPageSize}
          OFFSET ${offset}
        `;

  const tasks = tasksSource.map((row) => ({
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
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    group: requested.group ? row.groupLabel : "",
  }));

  return {
    tasks,
    total,
    hasWork,
    page,
    pageCount,
    sort: requested.sort,
    dir: requested.dir,
    q: requested.q,
    teamId,
    filterTeamName,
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
      open: Number(countRows[0]?.open ?? 0),
      overdue: Number(countRows[0]?.overdue ?? 0),
    },
  };
}

function buildIssueFilters(input: {
  actorId: string;
  workspaceId: string;
  teamId: string;
  projectId: string;
  status: string;
  assigneeId: string;
  priority: string;
  q: string;
}) {
  const parts: Prisma.Sql[] = [
    Prisma.sql`project."workspaceId" = ${input.workspaceId}`,
    Prisma.sql`project."archivedAt" IS NULL`,
    Prisma.sql`EXISTS (
      SELECT 1 FROM "ProjectMember" member
      WHERE member."projectId" = project.id AND member."userId" = ${input.actorId}
    )`,
  ];

  if (input.teamId === "none") {
    parts.push(Prisma.sql`project."teamId" IS NULL`);
  } else if (input.teamId) {
    parts.push(Prisma.sql`project."teamId" = ${input.teamId}`);
  }

  if (input.projectId) {
    parts.push(Prisma.sql`project.id = ${input.projectId}`);
  }

  if (input.status) {
    parts.push(Prisma.sql`status.name = ${input.status}`);
  }

  if (input.assigneeId === "none") {
    parts.push(Prisma.sql`issue."assigneeId" IS NULL`);
  } else if (input.assigneeId) {
    parts.push(Prisma.sql`issue."assigneeId" = ${input.assigneeId}`);
  }

  if (input.priority) {
    parts.push(Prisma.sql`issue.priority = ${input.priority}::"IssuePriority"`);
  }

  const needle = input.q.trim();

  if (needle) {
    const like = `%${escapeLike(needle)}%`;
    const keyMatch = needle.match(/^([A-Za-z][A-Za-z0-9]*)-(\d+)$/);
    const searchParts: Prisma.Sql[] = [
      Prisma.sql`issue.title ILIKE ${like} ESCAPE '\\'`,
      Prisma.sql`project.name ILIKE ${like} ESCAPE '\\'`,
      Prisma.sql`project.key ILIKE ${like} ESCAPE '\\'`,
      Prisma.sql`COALESCE(team.name, '') ILIKE ${like} ESCAPE '\\'`,
      Prisma.sql`COALESCE(assignee.name, '') ILIKE ${like} ESCAPE '\\'`,
      Prisma.sql`reporter.name ILIKE ${like} ESCAPE '\\'`,
      Prisma.sql`status.name ILIKE ${like} ESCAPE '\\'`,
      Prisma.sql`(project.key || '-' || issue.number::text) ILIKE ${like} ESCAPE '\\'`,
    ];

    if (keyMatch) {
      searchParts.push(
        Prisma.sql`(LOWER(project.key) = LOWER(${keyMatch[1]}) AND issue.number = ${Number(keyMatch[2])})`,
      );
    }

    parts.push(Prisma.sql`(${Prisma.join(searchParts, " OR ")})`);
  }

  return Prisma.join(parts, " AND ");
}

function groupLabelSql(group: DashboardGroup | "") {
  if (group === "team") {
    return Prisma.sql`COALESCE(team.name, 'No team')`;
  }

  if (group === "project") {
    return Prisma.sql`project.name`;
  }

  if (group === "status") {
    return Prisma.sql`status.name`;
  }

  if (group === "assignee") {
    return Prisma.sql`COALESCE(assignee.name, 'Unassigned')`;
  }

  return Prisma.sql`''`;
}

function buildOrderSql(sort: DashboardSort, dir: DashboardDir, group: DashboardGroup | "") {
  const direction = dir === "desc" ? Prisma.sql`DESC` : Prisma.sql`ASC`;
  const parts: Prisma.Sql[] = [];

  if (group === "team") {
    parts.push(Prisma.sql`COALESCE(team.name, 'No team') ASC`);
  } else if (group === "project") {
    parts.push(Prisma.sql`project.name ASC`);
  } else if (group === "status") {
    parts.push(Prisma.sql`status.position ASC`, Prisma.sql`status.name ASC`);
  } else if (group === "assignee") {
    parts.push(Prisma.sql`COALESCE(assignee.name, 'Unassigned') ASC`);
  }

  if (sort === "work") {
    parts.push(Prisma.sql`project.key ${direction}`, Prisma.sql`issue.number ${direction}`);
  } else if (sort === "assignee") {
    parts.push(Prisma.sql`COALESCE(assignee.name, 'Unassigned') ${direction}`);
  } else if (sort === "reporter") {
    parts.push(Prisma.sql`reporter.name ${direction}`);
  } else if (sort === "priority") {
    parts.push(Prisma.sql`issue.priority ${direction}`);
  } else if (sort === "status") {
    parts.push(Prisma.sql`status.position ${direction}`, Prisma.sql`status.name ${direction}`);
  } else if (sort === "resolution") {
    parts.push(
      Prisma.sql`CASE WHEN status.category = 'DONE' THEN 'Done' ELSE 'Unresolved' END ${direction}`,
    );
  } else if (sort === "created") {
    parts.push(Prisma.sql`issue."createdAt" ${direction}`);
  } else {
    parts.push(Prisma.sql`issue."updatedAt" ${direction}`);
  }

  parts.push(Prisma.sql`issue."updatedAt" DESC`, Prisma.sql`issue.number DESC`);
  return Prisma.join(parts, ", ");
}

function escapeLike(value: string) {
  return value.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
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
  const dir: DashboardDir =
    input.dir === "asc" || input.dir === "desc" ? input.dir : sort === "created" || sort === "updated" ? "desc" : "asc";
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

function uniquePeople(members: { user: { id: string; name: string } }[]) {
  const people = new Map<string, string>();

  for (const member of members) {
    people.set(member.user.id, member.user.name);
  }

  return [...people.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((left, right) => left.name.localeCompare(right.name));
}
