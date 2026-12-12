"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  cardClass,
  inputClass,
  primaryButtonClass,
  rowButtonClass,
  rowQuietButtonClass,
  selectClass,
} from "@/components/screen";
import { StatusCount, type CountTone } from "@/components/status-count";
import { formatDateRange } from "@/lib/format";
import { projectMarkClass } from "@/lib/project-mark";
import { sendJson } from "@/lib/post-json";

type Sprint = { id: string; name: string; goal: string; startsOn: string; endsOn: string; state: string };
type Card = {
  id: string;
  number: number;
  title: string;
  type: string;
  points: number | null;
  subtasks: number;
  sprintId: string | null;
  parent: { number: number; title: string } | null;
};

export function BacklogPanel({
  projectId,
  projectKey,
  canEdit,
  sprints,
  issues,
}: {
  projectId: string;
  projectKey: string;
  canEdit: boolean;
  sprints: Sprint[];
  issues: Card[];
}) {
  const active = sprints.find((sprint) => sprint.state === "ACTIVE") ?? null;
  const planned = sprints.filter((sprint) => sprint.state === "PLANNED");
  const completed = sprints.filter((sprint) => sprint.state === "COMPLETED");
  const plannedWork = issues.filter((issue) => issue.type !== "SUBTASK");
  const backlog = plannedWork.filter((issue) => !issue.sprintId);
  const activeIssues = active ? plannedWork.filter((issue) => issue.sprintId === active.id) : [];
  const backlogPoints = backlog.reduce((sum, issue) => sum + (issue.points ?? 0), 0);
  const activeChoice = active ? [{ id: active.id, name: `${active.name} (active)` }] : [];
  const plannedChoices = planned.map((sprint) => ({ id: sprint.id, name: sprint.name }));
  const openChoices = [...activeChoice, ...plannedChoices];
  const destinations = [{ id: "backlog", name: "Backlog" }, ...plannedChoices];

  return (
    <div className="mt-6 space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryTile label="Backlog" value={backlog.length} detail={`${backlogPoints} pts unplanned`} tone="slate" />
        <SummaryTile
          label="Active"
          value={activeIssues.length}
          detail={active ? active.name : "No sprint running"}
          tone={active ? "sky" : "slate"}
        />
        <SummaryTile label="Planned" value={planned.length} detail="Sprints ready to start" tone="amber" />
        <SummaryTile label="Completed" value={completed.length} detail="Finished sprints" tone="emerald" />
      </div>

      {canEdit ? <PlanSprint projectId={projectId} /> : null}

      {active ? (
        <section className={`${cardClass} overflow-hidden`}>
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/10 bg-gradient-to-r from-sky-50/80 to-white px-5 py-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-sky-800 uppercase">
                <span className="h-2 w-2 rounded-full bg-sky-500" aria-hidden="true" />
                Active sprint
              </p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-ink">{active.name}</h2>
              <p className="mt-1 text-sm text-slate">{formatDateRange(active.startsOn, active.endsOn)}</p>
              {active.goal ? <p className="mt-2 max-w-2xl text-sm leading-6 text-slate">{active.goal}</p> : null}
            </div>
            <Link href={`/projects/${projectId}/board`} className={rowQuietButtonClass}>
              Open board
            </Link>
          </div>
          <IssueGroup
            title="In this sprint"
            count={activeIssues.length}
            tone="sky"
            projectKey={projectKey}
            issues={activeIssues}
            canEdit={canEdit}
            choices={[{ id: "", name: "Backlog" }, ...plannedChoices]}
            plain
          />
          {canEdit ? <CompleteSprint sprintId={active.id} destinations={destinations} /> : null}
        </section>
      ) : null}

      <IssueGroup
        title="Backlog"
        count={backlog.length}
        tone="slate"
        projectKey={projectKey}
        issues={backlog}
        canEdit={canEdit}
        choices={openChoices}
        empty="Nothing unplanned. Search the board or create a task when you are ready."
      />

      {planned.map((sprint) => {
        const sprintIssues = plannedWork.filter((issue) => issue.sprintId === sprint.id);

        return (
          <section key={sprint.id} className={`${cardClass} overflow-hidden`}>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/10 bg-gradient-to-r from-amber-50/70 to-white px-5 py-4">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-amber-900 uppercase">
                  <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
                  Planned sprint
                </p>
                <h2 className="mt-1 text-lg font-semibold tracking-tight text-ink">{sprint.name}</h2>
                <p className="mt-1 text-sm text-slate">{formatDateRange(sprint.startsOn, sprint.endsOn)}</p>
                {sprint.goal ? <p className="mt-2 max-w-2xl text-sm leading-6 text-slate">{sprint.goal}</p> : null}
              </div>
              {canEdit ? <StartSprint sprintId={sprint.id} /> : null}
            </div>
            <IssueGroup
              title="Issues"
              count={sprintIssues.length}
              tone="amber"
              projectKey={projectKey}
              issues={sprintIssues}
              canEdit={canEdit}
              choices={[
                { id: "", name: "Backlog" },
                ...activeChoice,
                ...planned.filter((item) => item.id !== sprint.id).map((item) => ({ id: item.id, name: item.name })),
              ]}
              plain
            />
          </section>
        );
      })}

      {completed.length > 0 ? (
        <section className={`${cardClass} overflow-hidden`}>
          <div className="border-b border-ink/10 bg-canvas/50 px-5 py-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-ink uppercase">
              <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              Completed
            </h2>
          </div>
          <ul className="divide-y divide-ink/10">
            {completed.map((sprint) => {
              const kept = plannedWork.filter((issue) => issue.sprintId === sprint.id);

              return (
                <li key={sprint.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
                  <div>
                    <p className="text-sm font-semibold text-ink">{sprint.name}</p>
                    <p className="mt-0.5 text-xs text-slate">{formatDateRange(sprint.startsOn, sprint.endsOn)}</p>
                  </div>
                  <StatusCount count={kept.length} tone="emerald" unit="issue" showUnit />
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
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

function PlanSprint({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(true);
    setError(null);
    const result = await sendJson(`/api/projects/${projectId}/sprints`, "POST", {
      name: data.get("name"),
      goal: data.get("goal"),
      startsOn: data.get("startsOn"),
      endsOn: data.get("endsOn"),
    });

    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }

    form.reset();
    setPending(false);
    router.refresh();
  }

  return (
    <section className={`${cardClass} overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 bg-canvas/50 px-5 py-3">
        <div>
          <h2 className="text-sm font-semibold tracking-wide text-ink uppercase">Plan a sprint</h2>
          <p className="mt-0.5 text-xs text-slate">Name the next window of work, then pull issues into it.</p>
        </div>
        <button type="button" className={rowQuietButtonClass} onClick={() => setOpen((value) => !value)}>
          {open ? "Hide" : "Show"}
        </button>
      </div>
      {open ? (
        <form className="grid gap-4 px-5 py-5" onSubmit={onSubmit}>
          {error ? (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          ) : null}
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <label className="block text-sm font-medium text-slate">
              Name
              <input name="name" required placeholder="Sprint 12" className={inputClass} />
            </label>
            <label className="block text-sm font-medium text-slate">
              Goal
              <input name="goal" placeholder="What should this sprint achieve?" className={inputClass} />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <label className="block text-sm font-medium text-slate">
              Start
              <input name="startsOn" type="date" required className={inputClass} />
            </label>
            <label className="block text-sm font-medium text-slate">
              End
              <input name="endsOn" type="date" required className={inputClass} />
            </label>
            <button type="submit" className={`${primaryButtonClass} sm:mb-0.5`} disabled={pending}>
              {pending ? "Saving…" : "Plan sprint"}
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}

function IssueGroup({
  title,
  count,
  tone = "slate",
  projectKey,
  issues,
  canEdit,
  choices,
  plain = false,
  empty = "Nothing here.",
}: {
  title: string;
  count: number;
  tone?: CountTone;
  projectKey: string;
  issues: Card[];
  canEdit: boolean;
  choices: { id: string; name: string }[];
  plain?: boolean;
  empty?: string;
}) {
  const body = (
    <>
      <div className={plain ? "border-b border-ink/10 bg-canvas/30 px-5 py-3" : "border-b border-ink/10 bg-canvas/50 px-5 py-3"}>
        <h2 className="flex items-center justify-between gap-3 text-sm font-semibold tracking-wide text-ink uppercase">
          <span className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${toneDot(tone)}`} aria-hidden="true" />
            {title}
          </span>
          <StatusCount count={count} tone={tone} unit="issue" />
        </h2>
      </div>
      <IssueList projectKey={projectKey} issues={issues} canEdit={canEdit} choices={choices} empty={empty} />
    </>
  );

  if (plain) {
    return <div>{body}</div>;
  }

  return <section className={`${cardClass} overflow-hidden`}>{body}</section>;
}

function IssueList({
  projectKey,
  issues,
  canEdit = false,
  choices = [],
  empty,
}: {
  projectKey: string;
  issues: Card[];
  canEdit?: boolean;
  choices?: { id: string; name: string }[];
  empty: string;
}) {
  if (issues.length === 0) {
    return <p className="px-5 py-8 text-center text-sm text-slate">{empty}</p>;
  }

  return (
    <ul className="divide-y divide-ink/10">
      {issues.map((issue) => (
        <li key={issue.id} className="px-5 py-3.5 transition hover:bg-canvas/60">
          <div className="flex flex-wrap items-start gap-3">
            <span
              className={`mt-0.5 inline-flex h-8 min-w-12 items-center justify-center rounded-lg px-2 text-[11px] font-semibold tracking-wide ${projectMarkClass(projectKey)}`}
            >
              {projectKey}-{issue.number}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-ink">{issue.title}</h3>
                {issue.type === "EPIC" ? (
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-900">
                    Epic
                  </span>
                ) : null}
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate">
                <span>
                  {issue.points == null ? "No estimate" : `${issue.points} ${issue.points === 1 ? "point" : "points"}`}
                </span>
                {issue.subtasks > 0 ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {issue.subtasks} {issue.subtasks === 1 ? "subtask" : "subtasks"}
                    </span>
                  </>
                ) : null}
                {issue.parent ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Epic · {issue.parent.title}</span>
                  </>
                ) : null}
              </p>
              {canEdit && choices.length > 0 ? <MoveIssue issueId={issue.id} choices={choices} /> : null}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function MoveIssue({ issueId, choices }: { issueId: string; choices: { id: string; name: string }[] }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onChange(sprintId: string) {
    setPending(true);
    setError(null);
    const result = await sendJson(`/api/issues/${issueId}`, "PATCH", { sprintId: sprintId || null });
    setPending(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    router.refresh();
  }

  return (
    <label className="mt-3 flex max-w-xs flex-col gap-1.5 text-xs font-medium text-slate">
      Move to
      <span className="relative block">
        <select
          aria-label="Move to"
          className={`${selectClass} h-9 text-sm`}
          defaultValue=""
          disabled={pending}
          onChange={(event) => {
            const value = event.target.value;
            event.target.value = "";
            void onChange(value);
          }}
        >
          <option value="">Choose destination</option>
          {choices.map((choice) => (
            <option key={choice.id || "backlog"} value={choice.id}>
              {choice.name}
            </option>
          ))}
        </select>
        <Caret />
      </span>
      {error ? (
        <span role="alert" className="text-sm text-red-700">
          {error}
        </span>
      ) : null}
    </label>
  );
}

function StartSprint({ sprintId }: { sprintId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setPending(true);
    setError(null);
    const result = await sendJson(`/api/sprints/${sprintId}/start`, "POST", {});
    setPending(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    router.refresh();
  }

  return (
    <div className="text-right">
      <button type="button" className={rowButtonClass} onClick={start} disabled={pending}>
        {pending ? "Starting…" : "Start sprint"}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function CompleteSprint({ sprintId, destinations }: { sprintId: string; destinations: { id: string; name: string }[] }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    const result = await sendJson(`/api/sprints/${sprintId}/complete`, "POST", { destination: data.get("destination") });
    setPending(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    router.refresh();
  }

  return (
    <form
      className="grid gap-3 border-t border-ink/10 bg-canvas/40 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
      onSubmit={onSubmit}
    >
      <label className="block text-sm font-medium text-slate">
        Unfinished issues go to
        <span className="relative mt-2 block">
          <select name="destination" defaultValue="backlog" aria-label="Unfinished issues go to" className={selectClass}>
            {destinations.map((choice) => (
              <option key={choice.id} value={choice.id}>
                {choice.name}
              </option>
            ))}
          </select>
          <Caret />
        </span>
      </label>
      <button type="submit" className={rowQuietButtonClass} disabled={pending}>
        {pending ? "Completing…" : "Complete sprint"}
      </button>
      {error ? (
        <p role="alert" className="text-sm text-red-700 sm:col-span-2">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function toneDot(tone: CountTone) {
  if (tone === "sky") {
    return "bg-sky-500";
  }
  if (tone === "amber") {
    return "bg-amber-500";
  }
  if (tone === "emerald") {
    return "bg-emerald-500";
  }
  if (tone === "rose") {
    return "bg-rose-500";
  }
  return "bg-ink/30";
}

function Caret() {
  return (
    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-slate" aria-hidden="true">
      ▾
    </span>
  );
}
