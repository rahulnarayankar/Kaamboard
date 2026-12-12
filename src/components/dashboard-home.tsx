import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { QuickActions, TaskSort } from "@/components/dashboard-actions";
import { cardClass, linkClass } from "@/components/screen";
import { StatusCount, type CountTone } from "@/components/status-count";
import type { loadDashboardHome } from "@/lib/dashboard-home";
import { projectMarkClass } from "@/lib/project-mark";

type Home = Awaited<ReturnType<typeof loadDashboardHome>>;

export function DashboardHome({ name, home }: { name: string; home: Home }) {
  const projectCards = home.projects.slice(0, 6);
  const firstName = name.trim().split(/\s+/)[0] || name;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate">Welcome back</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{firstName}</h1>
          <p className="mt-1 text-sm text-slate">Your workspace at a glance — projects, people, and what’s due.</p>
        </div>
        <Link
          href="/account"
          className="inline-flex items-center gap-3 rounded-2xl border border-ink/10 bg-white px-3 py-2 shadow-sm transition hover:border-ink/20"
          aria-label={`Account for ${name}`}
        >
          <Avatar name={name} />
          <span className="hidden min-w-0 sm:block">
            <span className="block truncate text-sm font-semibold text-ink">{name}</span>
            <span className="block text-xs text-slate">Account</span>
          </span>
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryTile label="Assigned to you" value={home.summary.assigned} detail="Open work on your plate" tone="slate" />
        <SummaryTile label="Overdue" value={home.summary.overdue} detail="Past due date" tone="rose" />
        <SummaryTile label="Open in projects" value={home.summary.open} detail="Across your projects" tone="sky" />
        <SummaryTile label="Projects" value={home.summary.projects} detail={`${home.peopleCount} people in workspace`} tone="emerald" />
      </div>

      <QuickActions
        canCreateProject={home.canCreateProject}
        canInvite={home.canInvite}
        projects={home.projects.map((project) => ({ id: project.id, name: project.name, key: project.key }))}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] xl:items-start">
        <div className="space-y-6">
          <section className={`${cardClass} overflow-hidden`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 bg-canvas/50 px-5 py-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-ink uppercase">
                <span className="h-2 w-2 rounded-full bg-teal" aria-hidden="true" />
                Assigned tasks
              </h2>
              <TaskSort mode={home.mode} />
            </div>
            {home.tasks.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm font-semibold text-ink">
                  {home.mode === "open" ? "No open work in your projects" : "Nothing assigned to you"}
                </p>
                <p className="mt-1 text-sm text-slate">
                  {home.mode === "open"
                    ? "Create a task or open a project board to get started."
                    : "Choose All open work to see the rest of the queue."}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-ink/10">
                {home.tasks.map((task) => (
                  <li key={task.id}>
                    <Link
                      href={`/projects/${task.projectId}/issues/${task.number}`}
                      className="group flex items-start gap-3 px-5 py-3.5 transition hover:bg-canvas/70"
                    >
                      <span
                        className={`mt-0.5 inline-flex h-8 min-w-12 items-center justify-center rounded-lg px-2 text-[11px] font-semibold tracking-wide ${projectMarkClass(task.projectKey)}`}
                      >
                        {task.projectKey}-{task.number}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink group-hover:text-teal">
                          {task.title}
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate">
                          <span>{task.projectName}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`inline-flex rounded-full px-2 py-0.5 font-medium ${dueChip(task.dueKind)}`}>
                            {task.due}
                          </span>
                        </span>
                      </span>
                      <span className="mt-1 hidden text-slate transition group-hover:text-teal sm:inline" aria-hidden="true">
                        →
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t border-ink/10 px-5 py-3">
              <Link href="/dashboard?view=list" className={`${linkClass} text-sm`}>
                All work
              </Link>
            </div>
          </section>

          <section className={`${cardClass} overflow-hidden`}>
            <div className="flex items-center justify-between gap-3 border-b border-ink/10 bg-canvas/50 px-5 py-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-ink uppercase">
                <span className="h-2 w-2 rounded-full bg-sky-500" aria-hidden="true" />
                Recent activity
              </h2>
              <Link href="/dashboard?view=list" className={`${linkClass} text-sm`}>
                View all
              </Link>
            </div>
            {home.activity.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-slate">No activity yet.</p>
            ) : (
              <ul className="divide-y divide-ink/10">
                {home.activity.map((entry) => (
                  <li key={entry.id} className="flex gap-3 px-5 py-3.5">
                    <Avatar name={entry.actor} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-ink">
                        <span className="font-semibold">{entry.actor}</span> {entry.sentence}
                      </p>
                      <p className="mt-0.5 text-xs text-slate">{entry.when}</p>
                      <Link href={entry.href} className={`${linkClass} mt-1 inline-block text-sm`}>
                        {entry.label} · {entry.issueTitle}
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className={`${cardClass} overflow-hidden`}>
            <div className="flex items-center justify-between gap-3 border-b border-ink/10 bg-canvas/50 px-5 py-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-ink uppercase">
                <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
                Projects
              </h2>
              <Link href="/projects" className={`${linkClass} text-sm`}>
                View all
              </Link>
            </div>
            {projectCards.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-slate">You are not on a project yet.</p>
            ) : (
              <ul className="divide-y divide-ink/10">
                {projectCards.map((project) => (
                  <li key={project.id}>
                    <Link
                      href={`/projects/${project.id}/board`}
                      className="group flex items-center gap-3 px-5 py-3.5 transition hover:bg-canvas/70"
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-semibold ${projectMarkClass(project.key)}`}
                      >
                        {project.key.slice(0, 2)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink group-hover:text-teal">
                          {project.name}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-slate">
                          {project.description?.trim() || "Open the board to keep work moving"}
                        </span>
                      </span>
                      <StatusCount count={project.openCount} tone={project.openCount > 0 ? "sky" : "slate"} unit="task" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={`${cardClass} overflow-hidden`}>
            <div className="flex items-center justify-between gap-3 border-b border-ink/10 bg-canvas/50 px-5 py-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-ink uppercase">
                <span className="h-2 w-2 rounded-full bg-fuchsia-500" aria-hidden="true" />
                People
              </h2>
              <div className="flex items-center gap-3">
                <StatusCount count={home.peopleCount} tone="slate" unit="member" />
                <Link href="/people" className={`${linkClass} text-sm`}>
                  View all
                </Link>
              </div>
            </div>
            {home.people.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-slate">No one else is in this workspace yet.</p>
            ) : (
              <ul className="divide-y divide-ink/10">
                {home.people.map((person) => (
                  <li key={person.id} className="flex items-center gap-3 px-5 py-3.5">
                    <Avatar name={person.name} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{person.name}</p>
                      <p className="truncate text-xs text-slate">{person.email}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function SummaryTile({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: number;
  detail: string;
  tone: CountTone;
}) {
  const accents: Record<CountTone, string> = {
    slate: "border-ink/10",
    sky: "border-sky-200",
    amber: "border-amber-200",
    emerald: "border-emerald-200",
    rose: "border-rose-200",
  };

  return (
    <div className={`${cardClass} border ${accents[tone]} px-4 py-4`}>
      <p className="text-xs font-semibold tracking-wide text-slate uppercase">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-ink tabular-nums">{value}</p>
      <p className="mt-1 truncate text-xs text-slate">{detail}</p>
    </div>
  );
}

function dueChip(kind: "overdue" | "today" | "later" | "none") {
  if (kind === "overdue") {
    return "bg-rose-100 text-rose-900";
  }
  if (kind === "today") {
    return "bg-amber-100 text-amber-950";
  }
  if (kind === "later") {
    return "bg-sky-100 text-sky-950";
  }
  return "bg-ink/5 text-ink";
}
