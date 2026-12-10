import Link from "next/link";
import { NotificationList } from "@/components/notification-list";
import { cardClass } from "@/components/screen";
import { StatusCount, type CountTone } from "@/components/status-count";
import { formatDay } from "@/lib/format";
import { projectMarkClass } from "@/lib/project-mark";

type Issue = {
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

type Group = {
  id: string;
  title: string;
  issues: Issue[];
};

type Note = {
  id: string;
  body: string;
  createdAt: string;
  read: boolean;
  href: string;
};

export function MyWorkBoard({
  groups,
  notes,
}: {
  groups: Group[];
  notes: Note[];
}) {
  const openCount = groups.filter((group) => group.id !== "done").reduce((sum, group) => sum + group.issues.length, 0);
  const overdue = groups.find((group) => group.id === "overdue")?.issues.length ?? 0;
  const today = groups.find((group) => group.id === "today")?.issues.length ?? 0;
  const week = groups.find((group) => group.id === "week")?.issues.length ?? 0;
  const done = groups.find((group) => group.id === "done")?.issues.length ?? 0;
  const unread = notes.filter((note) => !note.read).length;

  return (
    <div className="mt-6 space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryTile label="Open" value={openCount} detail="Assigned to you" tone="slate" />
        <SummaryTile label="Overdue" value={overdue} detail="Past due date" tone="rose" />
        <SummaryTile label="Due soon" value={today + week} detail="Today and this week" tone="amber" />
        <SummaryTile label="Done" value={done} detail="Completed work" tone="emerald" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="space-y-4">
          {groups.length === 0 ? (
            <section className={`${cardClass} px-6 py-10 text-center`}>
              <p className="text-base font-semibold text-ink">Your queue is clear</p>
              <p className="mt-2 text-sm text-slate">Nothing is assigned to you right now.</p>
              <Link href="/projects" className="mt-4 inline-flex text-sm font-medium text-teal hover:underline">
                Browse projects
              </Link>
            </section>
          ) : (
            groups.map((group) => (
              <section key={group.id} className={`${cardClass} overflow-hidden`}>
                <div className="flex items-center justify-between gap-3 border-b border-ink/10 bg-canvas/50 px-5 py-3">
                  <h2 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-ink uppercase">
                    <span className={`h-2 w-2 rounded-full ${dotTone(group.id)}`} aria-hidden="true" />
                    {group.title}
                  </h2>
                  <StatusCount count={group.issues.length} tone={workTone(group.id)} unit="issue" />
                </div>
                <ul className="divide-y divide-ink/10">
                  {group.issues.map((issue) => (
                    <li key={issue.id}>
                      <Link
                        href={`/projects/${issue.projectId}/issues/${issue.number}`}
                        className="group flex items-start gap-3 px-5 py-3.5 transition hover:bg-canvas/70"
                      >
                        <span
                          className={`mt-0.5 inline-flex h-8 min-w-12 items-center justify-center rounded-lg px-2 text-[11px] font-semibold tracking-wide ${projectMarkClass(issue.projectKey)}`}
                        >
                          {issue.projectKey}-{issue.number}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-ink group-hover:text-teal">
                            {issue.title}
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate">
                            <span>{issue.projectName}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 font-medium ${statusChip(group.id)}`}
                            >
                              {issue.status}
                            </span>
                            {issue.dueAt ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className={group.id === "overdue" ? "font-medium text-rose-700" : ""}>
                                  Due {formatDay(issue.dueAt)}
                                </span>
                              </>
                            ) : null}
                          </span>
                        </span>
                        <span className="mt-1 hidden text-slate transition group-hover:text-teal sm:inline" aria-hidden="true">
                          →
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>

        <aside className={`${cardClass} overflow-hidden lg:sticky lg:top-6`}>
          <div className="flex items-center justify-between gap-3 border-b border-ink/10 bg-canvas/50 px-5 py-3">
            <h2 className="text-sm font-semibold tracking-wide text-ink uppercase">Notifications</h2>
            {unread > 0 ? <StatusCount count={unread} tone="sky" /> : null}
          </div>
          <div className="px-5 py-4">
            <NotificationList notes={notes} compact />
          </div>
        </aside>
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
      <p className="mt-1 text-xs text-slate">{detail}</p>
    </div>
  );
}

function workTone(id: string): CountTone {
  if (id === "overdue") {
    return "rose";
  }

  if (id === "today") {
    return "amber";
  }

  if (id === "week") {
    return "sky";
  }

  if (id === "done") {
    return "emerald";
  }

  return "slate";
}

function dotTone(id: string) {
  if (id === "overdue") {
    return "bg-rose-500";
  }

  if (id === "today") {
    return "bg-amber-500";
  }

  if (id === "week") {
    return "bg-sky-500";
  }

  if (id === "done") {
    return "bg-emerald-500";
  }

  return "bg-ink/30";
}

function statusChip(groupId: string) {
  if (groupId === "overdue") {
    return "bg-rose-100 text-rose-900";
  }

  if (groupId === "done") {
    return "bg-emerald-100 text-emerald-900";
  }

  if (groupId === "today" || groupId === "week") {
    return "bg-amber-100 text-amber-950";
  }

  return "bg-ink/5 text-ink";
}
