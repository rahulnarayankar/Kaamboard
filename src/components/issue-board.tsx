"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type DragEvent, type ReactNode } from "react";
import { cardClass, primaryButtonClass, selectClass } from "@/components/screen";
import { sendJson } from "@/lib/post-json";

type Status = { id: string; name: string; category: string };
type Card = {
  id: string;
  number: number;
  title: string;
  type: string;
  priority: string;
  points: number | null;
  dueAt: string | null;
  when: string;
  overdue: boolean;
  statusId: string;
  assignee: { id: string; name: string } | null;
};

export function IssueBoard({
  projectId,
  projectKey,
  canEdit,
  statuses,
  members,
  issues,
  filters,
}: {
  projectId: string;
  projectKey: string;
  canEdit: boolean;
  statuses: Status[];
  members: { id: string; name: string }[];
  issues: Card[];
  filters: { assignee: string; type: string; priority: string };
}) {
  const router = useRouter();
  const [items, setItems] = useState(issues);
  const [seen, setSeen] = useState(signature(issues));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const incoming = signature(issues);

  if (seen !== incoming) {
    setSeen(incoming);
    setItems(issues);
  }

  async function move(issueId: string, statusId: string, index: number) {
    const current = items.find((item) => item.id === issueId);

    if (!current || pending) {
      return;
    }

    const previous = items;
    setItems(placeCard(items, issueId, statusId, index));
    setPending(true);
    setError(null);
    const result = await sendJson(`/api/issues/${issueId}/move`, "PATCH", { statusId, index });
    setPending(false);

    if (!result.ok) {
      setItems(previous);
      setError(result.error);
      return;
    }

    router.refresh();
  }

  function onDrop(statusId: string, beforeId: string | null) {
    return (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      event.stopPropagation();
      const issueId = event.dataTransfer.getData("text/plain");

      if (!issueId || issueId === beforeId) {
        return;
      }

      void move(issueId, statusId, dropIndex(items, statusId, beforeId, issueId));
    };
  }

  return (
    <div className="mt-6">
      <form method="get" className={`${cardClass} grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end`}>
        <Filter label="Assignee" name="assignee" value={filters.assignee}>
          <option value="">Anyone</option>
          <option value="unassigned">Unassigned</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </Filter>
        <Filter label="Type" name="type" value={filters.type}>
          <option value="">Any type</option>
          <option value="TASK">Task</option>
          <option value="BUG">Bug</option>
          <option value="STORY">Story</option>
          <option value="EPIC">Epic</option>
          <option value="SUBTASK">Subtask</option>
        </Filter>
        <Filter label="Priority" name="priority" value={filters.priority}>
          <option value="">Any priority</option>
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
        </Filter>
        <button type="submit" className={primaryButtonClass}>
          Show
        </button>
      </form>
      {error ? (
        <p role="alert" className="mt-4 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <section className="mt-4 grid grid-cols-1 items-start gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statuses.map((status) => {
          const cards = items.filter((item) => item.statusId === status.id && matches(item, filters));

          return (
            <div
              key={status.id}
              className="flex flex-col rounded-2xl bg-ink/[0.04] p-3"
              onDragOver={(event) => {
                if (canEdit) {
                  event.preventDefault();
                }
              }}
              onDrop={canEdit ? onDrop(status.id, null) : undefined}
            >
              <h2 className="text-base font-semibold">
                {status.name}
                <span className="ml-2 text-sm font-medium text-slate">{cards.length}</span>
              </h2>
              {cards.length === 0 ? <p className="mt-4 text-sm text-slate">Nothing here.</p> : null}
              <ul className="mt-4 flex flex-col gap-3">
                {cards.map((issue) => (
                  <li
                    key={issue.id}
                    draggable={canEdit}
                    onDragStart={(event) => {
                      event.dataTransfer.setData("text/plain", issue.id);
                      event.dataTransfer.effectAllowed = "move";
                    }}
                    onDragOver={(event) => {
                      if (canEdit) {
                        event.preventDefault();
                        event.stopPropagation();
                      }
                    }}
                    onDrop={canEdit ? onDrop(status.id, issue.id) : undefined}
                    className={
                      issue.overdue
                        ? `${canEdit ? "cursor-grab active:cursor-grabbing" : ""} rounded-xl border border-red-300 bg-white p-3 shadow-sm`
                        : `${canEdit ? "cursor-grab active:cursor-grabbing" : ""} rounded-xl border border-ink/10 bg-white p-3 shadow-sm`
                    }
                  >
                    <p className="text-sm font-medium text-slate">
                      {projectKey}-{issue.number}
                    </p>
                    <h3 className="mt-1 text-lg font-semibold leading-6">
                      <Link href={`/projects/${projectId}/issues/${issue.number}`} className="hover:underline">
                        {issue.title}
                      </Link>
                    </h3>
                    <p className="mt-2 text-sm text-slate">{issue.when}</p>
                    <p className="mt-3 text-sm text-slate">
                      {label(issue.type)}
                      {" · "}
                      {label(issue.priority)}
                      {issue.points != null ? ` · ${issue.points} ${issue.points === 1 ? "point" : "points"}` : ""}
                      {issue.assignee ? ` · ${issue.assignee.name}` : ""}
                      {issue.dueAt ? ` · Due ${issue.dueAt}` : ""}
                      {issue.overdue ? <span className="font-medium text-red-700"> · Overdue</span> : null}
                    </p>
                    {canEdit ? (
                      <label className="mt-3 block text-sm font-medium text-slate">
                        Move to
                        <span className="relative mt-2 block">
                          <select
                            aria-label={`Move ${projectKey}-${issue.number}`}
                            className={selectClass}
                            value={issue.statusId}
                            disabled={pending}
                            onMouseDown={(event) => event.stopPropagation()}
                            onChange={(event) => {
                              const statusId = event.target.value;
                              void move(issue.id, statusId, dropIndex(items, statusId, null, issue.id));
                            }}
                          >
                            {statuses.map((option) => (
                              <option key={option.id} value={option.id}>
                                {option.name}
                              </option>
                            ))}
                          </select>
                          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-slate" aria-hidden="true">
                            ▾
                          </span>
                        </span>
                      </label>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>
    </div>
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
    <label className="block text-sm font-medium text-slate">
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

function matches(issue: Card, filters: { assignee: string; type: string; priority: string }) {
  if (filters.assignee === "unassigned" && issue.assignee) {
    return false;
  }

  if (filters.assignee && filters.assignee !== "unassigned" && issue.assignee?.id !== filters.assignee) {
    return false;
  }

  if (filters.type && issue.type !== filters.type) {
    return false;
  }

  if (filters.priority && issue.priority !== filters.priority) {
    return false;
  }

  return true;
}

function placeCard(list: Card[], issueId: string, statusId: string, index: number) {
  const moving = list.find((item) => item.id === issueId);

  if (!moving) {
    return list;
  }

  const rest = list.filter((item) => item.id !== issueId);
  const column = rest.filter((item) => item.statusId === statusId);
  const at = Math.max(0, Math.min(index, column.length));
  const nextColumn = [...column.slice(0, at), { ...moving, statusId }, ...column.slice(at)];
  const next = list.flatMap((item) => {
    if (item.id === issueId || item.statusId === statusId) {
      return [];
    }

    return [item];
  });

  return [...next, ...nextColumn];
}

function dropIndex(list: Card[], statusId: string, beforeId: string | null, movingId: string) {
  const column = list.filter((item) => item.statusId === statusId && item.id !== movingId);

  if (!beforeId) {
    return column.length;
  }

  const index = column.findIndex((item) => item.id === beforeId);
  return index < 0 ? column.length : index;
}

function signature(list: Card[]) {
  return list.map((item, index) => `${item.id}:${item.statusId}:${index}`).join("|");
}

function label(value: string) {
  if (value === "BUG") {
    return "Bug";
  }

  if (value === "STORY") {
    return "Story";
  }

  if (value === "HIGH") {
    return "High";
  }

  if (value === "LOW") {
    return "Low";
  }

  if (value === "MEDIUM") {
    return "Medium";
  }

  if (value === "EPIC") {
    return "Epic";
  }

  if (value === "SUBTASK") {
    return "Subtask";
  }

  return "Task";
}
