import Link from "next/link";
import { QuickActions, TaskSort } from "@/components/dashboard-actions";
import { cardClass, linkClass } from "@/components/screen";
import type { loadDashboardHome } from "@/lib/dashboard-home";

type Home = Awaited<ReturnType<typeof loadDashboardHome>>;

const marks = [
  "bg-emerald-100 text-emerald-700",
  "bg-sky-100 text-sky-700",
  "bg-orange-100 text-orange-700",
  "bg-fuchsia-100 text-fuchsia-700",
  "bg-indigo-100 text-indigo-700",
];

export function DashboardHome({ name, home }: { name: string; home: Home }) {
  const projectCards = home.projects.slice(0, 6);

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-ink">Dashboard</h1>
        <Link
          href="/account"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white"
          aria-label={`Account for ${name}`}
        >
          {initials(name)}
        </Link>
      </div>
      <div className="mt-5">
        <QuickActions
          canCreateProject={home.canCreateProject}
          canInvite={home.canInvite}
          projects={home.projects.map((project) => ({ id: project.id, name: project.name, key: project.key }))}
        />
      </div>
      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className={`${cardClass} p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Assigned tasks</h2>
            <TaskSort mode={home.mode} />
          </div>
          {home.tasks.length === 0 ? (
            <p className="mt-6 text-sm text-slate">
              {home.mode === "open" ? "No open work in your projects." : "Nothing is assigned to you. Choose All open work to see the rest."}
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-ink/10">
              {home.tasks.map((task) => (
                <li key={task.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{task.title}</p>
                    <p className="mt-0.5 truncate text-xs text-slate">
                      {task.projectName}
                      {" · "}
                      {task.due}
                    </p>
                  </div>
                  <Link
                    href={`/projects/${task.projectId}/issues/${task.number}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate hover:bg-canvas hover:text-ink"
                    aria-label={`Open ${task.projectKey}-${task.number}`}
                  >
                    <EyeIcon />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3">
            <Link href="/dashboard?view=list" className={`${linkClass} text-sm`}>
              All work
            </Link>
          </div>
        </section>
        <section className={`${cardClass} p-5`}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Projects</h2>
            <Link href="/projects" className={`${linkClass} text-sm`}>
              View all
            </Link>
          </div>
          {projectCards.length === 0 ? (
            <p className="mt-6 text-sm text-slate">You are not on a project yet.</p>
          ) : (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {projectCards.map((project) => (
                <li key={project.id}>
                  <Link href={`/projects/${project.id}/issues`} className="flex gap-3 rounded-xl p-2 hover:bg-canvas">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-semibold ${markClass(project.key)}`}
                    >
                      {project.key.slice(0, 2)}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-ink">{project.name}</span>
                      <span className="mt-0.5 block text-xs text-slate">
                        {project.openCount} {project.openCount === 1 ? "task" : "tasks"} open
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
        <section className={`${cardClass} p-5`}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Recent activity</h2>
            <Link href="/dashboard?view=list" className={`${linkClass} text-sm`}>
              View all
            </Link>
          </div>
          {home.activity.length === 0 ? (
            <p className="mt-6 text-sm text-slate">No activity yet.</p>
          ) : (
            <ul className="mt-4 flex flex-col gap-4">
              {home.activity.map((entry) => (
                <li key={entry.id} className="flex gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-canvas text-xs font-semibold text-ink">
                    {initials(entry.actor)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm text-ink">
                      <span className="font-medium">{entry.actor}</span> {entry.sentence}
                    </p>
                    <p className="mt-0.5 text-xs text-slate">{entry.when}</p>
                    <Link href={entry.href} className={`${linkClass} mt-1 inline-block text-sm`}>
                      {entry.label} {entry.issueTitle}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className={`${cardClass} p-5`}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">People ({home.peopleCount})</h2>
            <Link href="/people" className={`${linkClass} text-sm`}>
              View all
            </Link>
          </div>
          {home.people.length === 0 ? (
            <p className="mt-6 text-sm text-slate">No one else is in this workspace yet.</p>
          ) : (
            <ul className="mt-4 grid gap-4 sm:grid-cols-3">
              {home.people.map((person) => (
                <li key={person.id} className="min-w-0 text-center">
                  <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-canvas text-sm font-semibold text-ink">
                    {initials(person.name)}
                  </span>
                  <p className="mt-2 truncate text-sm font-medium text-ink">{person.name}</p>
                  <p className="truncate text-xs text-slate">{person.email}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function markClass(key: string) {
  const total = [...key].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return marks[total % marks.length];
}

function initials(name: string) {
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "");

  return letters.join("") || "K";
}

function EyeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M2.5 12S6.5 6.5 12 6.5 21.5 12 21.5 12 17.5 17.5 12 17.5 2.5 12 2.5 12Z" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
