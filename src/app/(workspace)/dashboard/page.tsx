import { Fragment, Suspense, type ReactNode } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AccountFrame, PageHeading, PageLoading, SignedOut } from "@/components/account-frame";
import { DashboardHome } from "@/components/dashboard-home";
import { cardClass, inputClass, linkClass, primaryButtonClass, selectClass } from "@/components/screen";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import {
  dashboardPageSize,
  listDashboardTasks,
  type DashboardDir,
  type DashboardGroup,
  type DashboardSort,
} from "@/lib/dashboard-tasks";
import { loadDashboardHome } from "@/lib/dashboard-home";
import { formatWhen } from "@/lib/format";
import { listMyWork } from "@/lib/my-work";
import { canViewWorkspace } from "@/lib/permissions";
import { listProjects } from "@/lib/projects";

export const metadata = {
  title: "Dashboard · Kaamboard",
};

const taskColumns: { id: DashboardSort; label: string }[] = [
  { id: "work", label: "Work" },
  { id: "assignee", label: "Assignee" },
  { id: "reporter", label: "Reporter" },
  { id: "priority", label: "Priority" },
  { id: "status", label: "Status" },
  { id: "resolution", label: "Resolution" },
  { id: "created", label: "Created" },
  { id: "updated", label: "Updated" },
];

type DashboardQuery = {
  page?: string;
  sort?: string;
  dir?: string;
  q?: string;
  team?: string;
  project?: string;
  status?: string;
  assignee?: string;
  priority?: string;
  group?: string;
  view?: string;
  tasks?: string;
};

export default function DashboardPage({ searchParams }: { searchParams: Promise<DashboardQuery> }) {
  return (
    <Suspense fallback={<PageLoading label="Loading dashboard…" current="dashboard" shape="dashboard" />}>
      <DashboardPanel searchParams={searchParams} />
    </Suspense>
  );
}

async function DashboardPanel({ searchParams }: { searchParams: Promise<DashboardQuery> }) {
  await connection();
  const query = await searchParams;
  const requested = Number(query.page);
  const page = Number.isInteger(requested) && requested > 0 ? requested : 1;

  let actor: Awaited<ReturnType<typeof requireCurrentUser>>;

  try {
    actor = await requireCurrentUser();
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <SignedOut
          label="Dashboard"
          title="You are not signed in"
          lede="Sign in to see your workspace."
        />
      );
    }

    throw error;
  }

  const allowed = canViewWorkspace(actor.role);
  const db = getPrisma();

  if (!isWorkList(query)) {
    const home = allowed ? await loadDashboardHome(db, actor, query.tasks) : null;

    return (
      <AccountFrame nav current="dashboard" user={{ name: actor.name, email: actor.email }}>
        {home ? (
          <DashboardHome name={actor.name} home={home} />
        ) : (
          <p className="text-sm text-slate">You cannot view this workspace.</p>
        )}
      </AccountFrame>
    );
  }
  const emptyTasks = {
    tasks: [],
    total: 0,
    hasWork: false,
    page: 1,
    pageCount: 1,
    sort: "updated" as const,
    dir: "desc" as const,
    q: "",
    teamId: "",
    projectId: "",
    status: "",
    assigneeId: "",
    priority: "",
    group: "" as const,
    projects: [] as { id: string; name: string }[],
    teams: [] as { id: string; name: string }[],
    statuses: [] as string[],
    assignees: [] as { id: string; name: string }[],
    summary: { open: 0, overdue: 0 },
  };
  const [groups, projects, taskPage] = await Promise.all([
    allowed ? listMyWork(db, actor) : [],
    allowed ? listProjects(db, actor) : [],
    allowed
      ? listDashboardTasks(db, actor, {
          page,
          sort: query.sort,
          dir: query.dir,
          q: query.q,
          teamId: query.team,
          projectId: query.project,
          status: query.status,
          assigneeId: query.assignee,
          priority: query.priority,
          group: query.group,
        })
      : emptyTasks,
  ]);
  const {
    tasks,
    total,
    hasWork,
    page: currentPage,
    pageCount,
    sort,
    dir,
    q,
    teamId,
    projectId,
    status,
    assigneeId,
    priority,
    group,
    projects: taskProjects,
    teams,
    statuses,
    assignees,
    summary,
  } = taskPage;
  const openIssues = groups.filter((groupItem) => groupItem.id !== "done").flatMap((groupItem) => groupItem.issues);
  const activeProjects = projects.filter((project) => !project.archivedAt);
  const teamCount = new Set(activeProjects.map((project) => project.teamName).filter(Boolean)).size;
  const filters = { q, teamId, projectId, status, assigneeId, priority, group };
  const filtered = Boolean(q || teamId || projectId || status || assigneeId || priority || group);

  return (
    <AccountFrame nav current="dashboard" user={{ name: actor.name, email: actor.email }}>
      <Link href="/dashboard" className={`${linkClass} text-sm`}>
        Dashboard
      </Link>
      <PageHeading title={actor.workspaceName} />
      <p className="mt-2 text-base text-slate">
        {activeProjects.length} {activeProjects.length === 1 ? "project" : "projects"} across {teamCount}{" "}
        {teamCount === 1 ? "team" : "teams"}
      </p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Open work" value={summary.open} detail="Not finished" />
        <Stat label="Assigned to you" value={openIssues.length} detail="Open issues" href="/my-work" />
        <Stat label="Overdue" value={summary.overdue} detail="Past their due date" />
        <Stat label="Teams" value={teamCount} detail="On your projects" href="/people" />
      </div>
      <section className={`${cardClass} mt-4 p-5 sm:p-6`}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-semibold">Work</h2>
          <p className="text-sm text-slate">
            {total === 0 ? "0" : `${(currentPage - 1) * dashboardPageSize + 1}–${Math.min(currentPage * dashboardPageSize, total)}`} of {total}
          </p>
        </div>
        {hasWork ? (
          <form
            key={`${q}|${teamId}|${projectId}|${status}|${assigneeId}|${priority}|${group}|${sort}|${dir}`}
            method="get"
            className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
          >
            <input type="hidden" name="sort" value={sort} />
            <input type="hidden" name="dir" value={dir} />
            <label className="block text-xs font-medium text-slate sm:col-span-2">
              Search work
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Title, key, person, or project"
                className={inputClass}
              />
            </label>
            <Filter label="Team" name="team" value={teamId}>
              <option value="">All teams</option>
              <option value="none">No team</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </Filter>
            <Filter label="Project" name="project" value={projectId}>
              <option value="">All projects</option>
              {taskProjects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </Filter>
            <Filter label="Status" name="status" value={status}>
              <option value="">All statuses</option>
              {statuses.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Filter>
            <Filter label="Assignee" name="assignee" value={assigneeId}>
              <option value="">Anyone</option>
              <option value="none">Unassigned</option>
              {assignees.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </Filter>
            <Filter label="Priority" name="priority" value={priority}>
              <option value="">Any priority</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </Filter>
            <Filter label="Group" name="group" value={group}>
              <option value="">No grouping</option>
              <option value="team">Team</option>
              <option value="project">Project</option>
              <option value="status">Status</option>
              <option value="assignee">Assignee</option>
            </Filter>
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" className={primaryButtonClass}>
                Show
              </button>
              {filtered ? (
                <Link href={dashboardHref({ sort, dir })} className={`${linkClass} text-sm`}>
                  Clear filters
                </Link>
              ) : null}
            </div>
          </form>
        ) : (
          <p className="mt-4 text-sm text-slate">No work yet.</p>
        )}
        {hasWork ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[1100px] border-separate border-spacing-0 text-left text-sm">
              <thead>
                <tr>
                  {taskColumns.map((column) => {
                    const active = sort === column.id;
                    const upcoming = nextDir(column.id, sort, dir);

                    return (
                      <th
                        key={column.id}
                        scope="col"
                        aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}
                        className="border-b border-ink/10 bg-canvas px-3 py-2.5 text-left text-xs font-medium tracking-wide whitespace-nowrap text-slate uppercase first:rounded-l-lg last:rounded-r-lg"
                      >
                        <Link
                          href={dashboardHref({ sort: column.id, dir: upcoming, ...filters })}
                          className="inline-flex items-center gap-1.5 font-medium text-slate hover:text-ink"
                          aria-label={`Sort by ${column.label}, ${upcoming === "asc" ? "ascending" : "descending"}`}
                        >
                          {column.label}
                          <span className={active ? "text-ink" : "text-slate/60"} aria-hidden="true">
                            {active ? (dir === "asc" ? "↑" : "↓") : "↕"}
                          </span>
                        </Link>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {tasks.length === 0 ? (
                  <tr>
                    <td className="px-3 py-4 text-slate" colSpan={taskColumns.length}>
                      No work matches these filters.
                    </td>
                  </tr>
                ) : (
                  tasks.map((task, index) => {
                    const showGroup = Boolean(task.group) && (index === 0 || tasks[index - 1]?.group !== task.group);

                    return (
                      <Fragment key={task.id}>
                        {showGroup ? (
                          <tr>
                            <th
                              scope="rowgroup"
                              colSpan={taskColumns.length}
                              className="bg-white/50 px-3 py-2 text-left text-xs font-bold tracking-wide text-slate uppercase"
                            >
                              {task.group}
                            </th>
                          </tr>
                        ) : null}
                        <tr className="align-top">
                          <td className="border-b border-slate/15 px-3 py-3">
                            <p className="text-xs font-medium text-slate">{typeLabel(task.type)}</p>
                            <p className="mt-1">
                              <Link href={`/projects/${task.projectId}/issues/${task.number}`} className={linkClass}>
                                {task.projectKey}-{task.number}
                              </Link>
                              <span className="font-medium"> {task.title}</span>
                            </p>
                            <p className="mt-1 text-xs text-slate">
                              <Link href={`/projects/${task.projectId}/board`} className={linkClass}>
                                {task.projectName}
                              </Link>
                              {task.teamName ? ` · ${task.teamName}` : ""}
                            </p>
                          </td>
                          <td className="border-b border-slate/15 px-3 py-3 whitespace-nowrap">{task.assignee || "Unassigned"}</td>
                          <td className="border-b border-slate/15 px-3 py-3 whitespace-nowrap">{task.reporter}</td>
                          <td className="border-b border-slate/15 px-3 py-3 whitespace-nowrap">{priorityLabel(task.priority)}</td>
                          <td className="border-b border-slate/15 px-3 py-3 whitespace-nowrap">
                            <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusPill(task.category)}`}>
                              {task.status}
                            </span>
                          </td>
                          <td className="border-b border-slate/15 px-3 py-3 whitespace-nowrap">{task.resolution}</td>
                          <td className="border-b border-slate/15 px-3 py-3 whitespace-nowrap">{formatWhen(task.createdAt)}</td>
                          <td className="border-b border-slate/15 px-3 py-3 whitespace-nowrap">{formatWhen(task.updatedAt)}</td>
                        </tr>
                      </Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : null}
        {pageCount > 1 ? (
          <nav className="mt-4 flex flex-wrap items-center justify-end gap-1" aria-label="Work pages">
            <PageLink query={{ page: currentPage - 1, sort, dir, ...filters }} disabled={currentPage <= 1}>
              Previous
            </PageLink>
            {Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => (
              <PageLink key={number} query={{ page: number, sort, dir, ...filters }} current={number === currentPage}>
                {number}
              </PageLink>
            ))}
            <PageLink query={{ page: currentPage + 1, sort, dir, ...filters }} disabled={currentPage >= pageCount}>
              Next
            </PageLink>
          </nav>
        ) : null}
      </section>
    </AccountFrame>
  );
}

function dashboardHref(query: {
  page?: number;
  sort: DashboardSort;
  dir: DashboardDir;
  q?: string;
  teamId?: string;
  projectId?: string;
  status?: string;
  assigneeId?: string;
  priority?: string;
  group?: DashboardGroup | "";
}) {
  const params = new URLSearchParams();

  if (query.sort !== "updated" || query.dir !== "desc") {
    params.set("sort", query.sort);
    params.set("dir", query.dir);
  }

  if (query.q) {
    params.set("q", query.q);
  }

  if (query.teamId) {
    params.set("team", query.teamId);
  }

  if (query.projectId) {
    params.set("project", query.projectId);
  }

  if (query.status) {
    params.set("status", query.status);
  }

  if (query.assigneeId) {
    params.set("assignee", query.assigneeId);
  }

  if (query.priority) {
    params.set("priority", query.priority);
  }

  if (query.group) {
    params.set("group", query.group);
  }

  if (query.page && query.page > 1) {
    params.set("page", String(query.page));
  }

  const search = params.toString();
  return search ? `/dashboard?${search}` : "/dashboard";
}

function isWorkList(query: DashboardQuery) {
  return (
    query.view === "list" ||
    Boolean(query.q || query.team || query.project || query.status || query.assignee || query.priority || query.group || query.sort)
  );
}

function nextDir(column: DashboardSort, sort: DashboardSort, dir: DashboardDir): DashboardDir {
  if (sort !== column) {
    return column === "created" || column === "updated" ? "desc" : "asc";
  }

  return dir === "asc" ? "desc" : "asc";
}

function PageLink({
  query,
  current = false,
  disabled = false,
  children,
}: {
  query: {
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
  };
  current?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  const className = current
    ? "inline-flex h-9 min-w-9 items-center justify-center rounded-xl bg-ink px-3 text-sm font-medium text-mint"
    : "inline-flex h-9 min-w-9 items-center justify-center rounded-xl px-3 text-sm font-medium text-slate hover:bg-ink/5";

  if (disabled) {
    return (
      <span className={`${className} opacity-40`} aria-disabled="true">
        {children}
      </span>
    );
  }

  return (
    <Link href={dashboardHref(query)} className={className} aria-current={current ? "page" : undefined}>
      {children}
    </Link>
  );
}

function Filter({
  label,
  name,
  value,
  children,
}: {
  label: string;
  name: string;
  value: string;
  children: ReactNode;
}) {
  return (
    <label className="block text-xs font-medium text-slate">
      {label}
      <span className="relative mt-2 block">
        <select name={name} defaultValue={value} aria-label={label} className={selectClass}>
          {children}
        </select>
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-slate" aria-hidden="true">
          ▾
        </span>
      </span>
    </label>
  );
}

function Stat({
  label,
  value,
  detail,
  href,
}: {
  label: string;
  value: number;
  detail: string;
  href?: string;
}) {
  const body = (
    <>
      <p className="text-sm font-medium text-slate">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-sm text-slate">{detail}</p>
    </>
  );

  if (!href) {
    return <div className={`${cardClass} block p-5`}>{body}</div>;
  }

  return (
    <Link href={href} className={`${cardClass} block p-5`}>
      {body}
    </Link>
  );
}

function typeLabel(type: string) {
  if (type === "BUG") {
    return "Bug";
  }

  if (type === "STORY") {
    return "Story";
  }

  if (type === "EPIC") {
    return "Epic";
  }

  if (type === "SUBTASK") {
    return "Subtask";
  }

  return "Task";
}

function priorityLabel(priority: string) {
  if (priority === "HIGH") {
    return "High";
  }

  if (priority === "LOW") {
    return "Low";
  }

  return "Medium";
}

function statusPill(category: string) {
  if (category === "DONE") {
    return "bg-ink text-mint";
  }

  if (category === "IN_PROGRESS") {
    return "bg-white text-ink";
  }

  if (category === "IN_TESTING") {
    return "bg-teal/40 text-ink";
  }

  return "border border-slate/20 bg-white/80 text-ink";
}
