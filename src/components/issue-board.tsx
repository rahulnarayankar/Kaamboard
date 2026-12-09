"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type DragEvent, type ReactNode } from "react";
import { DialogCloseButton } from "@/components/dialog-close-button";
import { IssueForm } from "@/components/issue-form";
import { cardClass, primaryButtonClass, selectClass } from "@/components/screen";
import { StatusCount } from "@/components/status-count";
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

const dragType = "application/x-kaamboard-issue";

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
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overStatusId, setOverStatusId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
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
    }

    router.refresh();
  }

  function readDragId(event: DragEvent<HTMLElement>) {
    return event.dataTransfer.getData(dragType) || event.dataTransfer.getData("text/plain");
  }

  function allowDrop(event: DragEvent<HTMLElement>, statusId: string) {
    if (!canEdit || pending) {
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setOverStatusId(statusId);
  }

  function onDrop(statusId: string, beforeId: string | null) {
    return (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      event.stopPropagation();
      setOverStatusId(null);
      setDraggingId(null);
      const issueId = readDragId(event);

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
          const active = overStatusId === status.id;

          return (
            <div
              key={status.id}
              className={`flex min-h-56 flex-col rounded-2xl p-3 ${
                active ? "bg-teal/15 ring-2 ring-teal/40" : "bg-ink/[0.04]"
              }`}
              onDragOver={(event) => allowDrop(event, status.id)}
              onDragLeave={() => {
                if (overStatusId === status.id) {
                  setOverStatusId(null);
                }
              }}
              onDrop={canEdit ? onDrop(status.id, null) : undefined}
            >
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <span className="min-w-0 truncate">{status.name}</span>
                <StatusCount count={cards.length} category={status.category} unit="card" />
              </h2>
              {cards.length === 0 && !(canEdit && status.category === "TODO") ? (
                <p className="mt-4 text-sm text-slate">Nothing here.</p>
              ) : null}
              <ul className="mt-4 flex flex-1 flex-col gap-3">
                {cards.map((issue) => (
                  <li
                    key={issue.id}
                    draggable={canEdit && !pending}
                    onDragStart={(event) => {
                      if (!canEdit || pending) {
                        event.preventDefault();
                        return;
                      }

                      event.dataTransfer.setData(dragType, issue.id);
                      event.dataTransfer.setData("text/plain", issue.id);
                      event.dataTransfer.effectAllowed = "move";
                      setDraggingId(issue.id);
                    }}
                    onDragEnd={() => {
                      setDraggingId(null);
                      setOverStatusId(null);
                    }}
                    onDragOver={(event) => {
                      allowDrop(event, status.id);
                      event.stopPropagation();
                    }}
                    onDrop={canEdit ? onDrop(status.id, issue.id) : undefined}
                    className={
                      issue.overdue
                        ? `${canEdit ? "cursor-grab active:cursor-grabbing" : ""} ${
                            draggingId === issue.id ? "opacity-50" : ""
                          } rounded-xl border border-red-300 bg-white p-3 shadow-sm`
                        : `${canEdit ? "cursor-grab active:cursor-grabbing" : ""} ${
                            draggingId === issue.id ? "opacity-50" : ""
                          } rounded-xl border border-ink/10 bg-white p-3 shadow-sm`
                    }
                  >
                    <div className="flex items-start gap-2">
                      {canEdit ? (
                        <span
                          className="mt-0.5 inline-flex h-6 w-5 shrink-0 items-center justify-center text-slate"
                          aria-hidden="true"
                        >
                          <GripIcon />
                        </span>
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate">
                          {projectKey}-{issue.number}
                        </p>
                        <h3 className="mt-1 text-lg font-semibold leading-6">
                          <Link
                            href={`/projects/${projectId}/issues/${issue.number}`}
                            draggable={false}
                            onMouseDown={(event) => event.stopPropagation()}
                            className="hover:underline"
                          >
                            {issue.title}
                          </Link>
                        </h3>
                      </div>
                    </div>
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
                            onClick={(event) => event.stopPropagation()}
                            onChange={(event) => {
                              const nextStatusId = event.target.value;
                              void move(issue.id, nextStatusId, dropIndex(items, nextStatusId, null, issue.id));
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
                {canEdit && status.category === "TODO" ? (
                  <li>
                    <button
                      type="button"
                      onClick={() => setCreating(true)}
                      className="flex w-full items-center gap-2 rounded-xl border border-dashed border-ink/20 bg-white/70 px-3 py-3 text-left text-sm font-medium text-slate transition hover:border-teal/40 hover:bg-white hover:text-ink"
                    >
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-canvas text-slate" aria-hidden="true">
                        <EditIcon />
                      </span>
                      New task
                    </button>
                  </li>
                ) : null}
              </ul>
            </div>
          );
        })}
      </section>
      {creating ? (
        <NewIssueDialog
          projectId={projectId}
          members={members}
          onClose={() => setCreating(false)}
        />
      ) : null}
    </div>
  );
}

function NewIssueDialog({
  projectId,
  members,
  onClose,
}: {
  projectId: string;
  members: { id: string; name: string }[];
  onClose: () => void;
}) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 px-4 py-10"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="New issue"
        className="w-full max-w-lg rounded-2xl bg-white p-6 text-ink shadow-lg"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">New issue</h2>
          <DialogCloseButton onClick={onClose} />
        </div>
        <IssueForm projectId={projectId} members={members} onCreated={onClose} />
      </div>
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

function GripIcon() {
  return (
    <svg width="12" height="16" viewBox="0 0 12 16" fill="currentColor" aria-hidden="true">
      <circle cx="3" cy="3" r="1.2" />
      <circle cx="9" cy="3" r="1.2" />
      <circle cx="3" cy="8" r="1.2" />
      <circle cx="9" cy="8" r="1.2" />
      <circle cx="3" cy="13" r="1.2" />
      <circle cx="9" cy="13" r="1.2" />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M11.5 2.5a1.4 1.4 0 0 1 2 2L5.2 12.8 2 13.5l.7-3.2L11.5 2.5Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M10.2 3.8 12.2 5.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
