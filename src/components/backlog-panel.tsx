"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { cardClass, inputClass, primaryButtonClass, rowButtonClass, selectClass } from "@/components/screen";
import { StatusCount } from "@/components/status-count";
import { formatDateRange } from "@/lib/format";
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
  const activeChoice = active ? [{ id: active.id, name: `${active.name} (active)` }] : [];
  const plannedChoices = planned.map((sprint) => ({ id: sprint.id, name: sprint.name }));
  const openChoices = [...activeChoice, ...plannedChoices];
  const destinations = [{ id: "backlog", name: "Backlog" }, ...plannedChoices];

  return (
    <div className="mt-6 grid gap-4">
      {canEdit ? <PlanSprint projectId={projectId} /> : null}
      {active ? (
        <section className={`${cardClass} p-5 sm:p-6`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate">Active sprint</p>
              <h2 className="mt-1 text-lg font-semibold">{active.name}</h2>
              <p className="mt-1 text-sm text-slate">{formatDateRange(active.startsOn, active.endsOn)}</p>
              {active.goal ? <p className="mt-2 text-sm text-slate">{active.goal}</p> : null}
            </div>
            <Link href={`/projects/${projectId}/board`} className={rowButtonClass}>
              Open board
            </Link>
          </div>
          <IssueGroup
            title="Issues"
            count={plannedWork.filter((issue) => issue.sprintId === active.id).length}
            projectKey={projectKey}
            issues={plannedWork.filter((issue) => issue.sprintId === active.id)}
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
        projectKey={projectKey}
        issues={backlog}
        canEdit={canEdit}
        choices={openChoices}
      />
      {planned.map((sprint) => (
        <section key={sprint.id} className={`${cardClass} p-5 sm:p-6`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">{sprint.name}</h2>
              <p className="mt-1 text-sm text-slate">{formatDateRange(sprint.startsOn, sprint.endsOn)}</p>
              {sprint.goal ? <p className="mt-2 text-sm text-slate">{sprint.goal}</p> : null}
            </div>
            {canEdit ? <StartSprint sprintId={sprint.id} /> : null}
          </div>
          <IssueGroup
            title="Issues"
            count={plannedWork.filter((issue) => issue.sprintId === sprint.id).length}
            projectKey={projectKey}
            issues={plannedWork.filter((issue) => issue.sprintId === sprint.id)}
            canEdit={canEdit}
            choices={[
              { id: "", name: "Backlog" },
              ...activeChoice,
              ...planned.filter((item) => item.id !== sprint.id).map((item) => ({ id: item.id, name: item.name })),
            ]}
            plain
          />
        </section>
      ))}
      {completed.length > 0 ? (
        <section className={`${cardClass} p-5 sm:p-6`}>
          <h2 className="text-lg font-semibold">Completed</h2>
          <ul className="mt-3 grid gap-2">
            {completed.map((sprint) => {
              const kept = plannedWork.filter((issue) => issue.sprintId === sprint.id);

              return (
                <li key={sprint.id} className="text-sm text-slate">
                  {sprint.name}
                  {" · "}
                  {kept.length} finished
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function PlanSprint({ projectId }: { projectId: string }) {
  const router = useRouter();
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
    <form className={`${cardClass} grid gap-4 p-5 sm:p-6`} onSubmit={onSubmit}>
      <h2 className="text-lg font-semibold">Plan a sprint</h2>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <label className="block text-sm font-medium text-slate">
        Name
        <input name="name" required className={inputClass} />
      </label>
      <label className="block text-sm font-medium text-slate">
        Goal
        <input name="goal" className={inputClass} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate">
          Start
          <input name="startsOn" type="date" required className={inputClass} />
        </label>
        <label className="block text-sm font-medium text-slate">
          End
          <input name="endsOn" type="date" required className={inputClass} />
        </label>
      </div>
      <button type="submit" className={primaryButtonClass} disabled={pending}>
        {pending ? "Saving…" : "Plan sprint"}
      </button>
    </form>
  );
}

function IssueGroup({
  title,
  count,
  projectKey,
  issues,
  canEdit,
  choices,
  plain = false,
}: {
  title: string;
  count: number;
  projectKey: string;
  issues: Card[];
  canEdit: boolean;
  choices: { id: string; name: string }[];
  plain?: boolean;
}) {
  const body = (
    <>
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <span>{title}</span>
        <StatusCount count={count} unit="issue" />
      </h2>
      <IssueList projectKey={projectKey} issues={issues} canEdit={canEdit} choices={choices} />
    </>
  );

  if (plain) {
    return <div className="mt-4">{body}</div>;
  }

  return <section className={`${cardClass} p-5 sm:p-6`}>{body}</section>;
}

function IssueList({
  projectKey,
  issues,
  canEdit = false,
  choices = [],
}: {
  projectKey: string;
  issues: Card[];
  canEdit?: boolean;
  choices?: { id: string; name: string }[];
}) {
  if (issues.length === 0) {
    return <p className="mt-3 text-sm text-slate">Nothing here.</p>;
  }

  return (
    <ul className="mt-3 grid gap-3">
      {issues.map((issue) => (
        <li key={issue.id} className="rounded-2xl border border-slate/15 bg-white p-4">
          <p className="text-sm font-medium text-slate">
            {projectKey}-{issue.number}
            {issue.type === "EPIC" ? " · Epic" : ""}
          </p>
          <h3 className="mt-1 text-lg font-semibold">{issue.title}</h3>
          <p className="mt-2 text-sm text-slate">
            {issue.points == null ? "No estimate" : `${issue.points} ${issue.points === 1 ? "point" : "points"}`}
            {issue.subtasks > 0 ? ` · ${issue.subtasks} ${issue.subtasks === 1 ? "subtask" : "subtasks"}` : ""}
          </p>
          {issue.parent ? <p className="mt-2 text-sm text-slate">Epic · {issue.parent.title}</p> : null}
          {canEdit && choices.length > 0 ? <MoveIssue issueId={issue.id} choices={choices} /> : null}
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
    <label className="mt-3 block text-sm font-medium text-slate">
      Move to
      <span className="relative mt-2 block">
        <select
          aria-label="Move to"
          className={selectClass}
          defaultValue=""
          disabled={pending}
          onChange={(event) => {
            const value = event.target.value;
            event.target.value = "";
            void onChange(value);
          }}
        >
          <option value="">Choose</option>
          {choices.map((choice) => (
            <option key={choice.id || "backlog"} value={choice.id}>
              {choice.name}
            </option>
          ))}
        </select>
        <Caret />
      </span>
      {error ? (
        <span role="alert" className="mt-2 block text-sm text-red-700">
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
    <div>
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
    <form className="mt-4 grid gap-3 border-t border-slate/15 pt-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end" onSubmit={onSubmit}>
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
      <button type="submit" className={rowButtonClass} disabled={pending}>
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

function Caret() {
  return (
    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-slate" aria-hidden="true">
      ▾
    </span>
  );
}
