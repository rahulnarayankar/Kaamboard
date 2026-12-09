"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { inputClass, primaryButtonClass, rowQuietButtonClass, selectClass } from "@/components/screen";
import { sendJson } from "@/lib/post-json";

type Person = { id: string; name: string };
type Status = { id: string; name: string };

export function IssueEditor({
  projectId,
  issue,
  statuses,
  members,
  epics,
  canEdit,
}: {
  projectId: string;
  issue: {
    id: string;
    title: string;
    description: string;
    type: string;
    priority: string;
    points: number | null;
    statusId: string;
    assigneeId: string | null;
    dueAt: string | null;
    parentId: string | null;
    parent: { number: number; title: string } | null;
  };
  epics: { id: string; number: number; title: string }[];
  statuses: Status[];
  members: Person[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    setSaved(false);
    const assignee = data.get("assigneeId");
    const dueAt = data.get("dueAt");
    const parent = data.get("parentId");
    const points = data.get("points");
    const result = await sendJson(`/api/issues/${issue.id}`, "PATCH", {
      title: data.get("title"),
      description: data.get("description"),
      ...(issue.type === "SUBTASK" ? {} : { type: data.get("type") }),
      priority: data.get("priority"),
      statusId: data.get("statusId"),
      assigneeId: typeof assignee === "string" && assignee ? assignee : null,
      dueAt: typeof dueAt === "string" && dueAt ? dueAt : null,
      ...(issue.type === "SUBTASK" || issue.type === "EPIC"
        ? {}
        : { parentId: typeof parent === "string" && parent ? parent : null }),
      ...(issue.type === "TASK" || issue.type === "BUG" || issue.type === "STORY"
        ? { points: typeof points === "string" && points !== "" ? Number(points) : null }
        : {}),
    });

    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }

    setSaved(true);
    setPending(false);
    router.refresh();
  }

  async function remove() {
    if (!window.confirm("Delete this issue and its files?")) {
      return;
    }

    setPending(true);
    setError(null);
    const result = await sendJson<{ ok: true }>(`/api/issues/${issue.id}`, "DELETE", {});

    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }

    router.push(`/projects/${projectId}/issues`);
    router.refresh();
  }

  if (!canEdit) {
    return (
      <dl className="mt-4 grid gap-4 text-sm">
        <Item label="Status" value={statuses.find((status) => status.id === issue.statusId)?.name ?? ""} />
        <Item label="Type" value={labelFor(issue.type)} />
        <Item
          label={issue.type === "SUBTASK" ? "Parent" : "Epic"}
          value={issue.parent?.title ?? epics.find((epic) => epic.id === issue.parentId)?.title ?? "None"}
        />
        <Item label="Priority" value={labelFor(issue.priority)} />
        <Item label="Story points" value={issue.points == null ? "None" : String(issue.points)} />
        <Item label="Assignee" value={members.find((member) => member.id === issue.assigneeId)?.name ?? "Unassigned"} />
        <Item label="Due" value={issue.dueAt ?? "None"} />
        <div>
          <dt className="text-slate">Description</dt>
          <dd className="mt-1 whitespace-pre-wrap">{issue.description || "No description"}</dd>
        </div>
      </dl>
    );
  }

  return (
    <form className="mt-4 grid gap-4" onSubmit={onSubmit}>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <label className="block text-sm font-medium text-slate">
        Title
        <input name="title" required defaultValue={issue.title} className={inputClass} />
      </label>
      <label className="block text-sm font-medium text-slate">
        Description
        <textarea name="description" rows={4} defaultValue={issue.description} className={`${inputClass} py-3`} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select name="statusId" label="Status" defaultValue={issue.statusId}>
          {statuses.map((status) => (
            <option key={status.id} value={status.id}>
              {status.name}
            </option>
          ))}
        </Select>
        {issue.type === "SUBTASK" ? (
          <Item label="Type" value="Subtask" />
        ) : (
          <Select name="type" label="Type" defaultValue={issue.type}>
            <option value="TASK">Task</option>
            <option value="BUG">Bug</option>
            <option value="STORY">Story</option>
            <option value="EPIC">Epic</option>
          </Select>
        )}
        {issue.type === "SUBTASK" ? (
          <Item label="Parent" value={issue.parent ? `${issue.parent.number} ${issue.parent.title}` : "None"} />
        ) : issue.type === "EPIC" ? null : (
          <Select name="parentId" label="Epic" defaultValue={issue.parentId ?? ""}>
            <option value="">None</option>
            {epics.map((epic) => (
              <option key={epic.id} value={epic.id}>
                {epic.title}
              </option>
            ))}
          </Select>
        )}
        <Select name="priority" label="Priority" defaultValue={issue.priority}>
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
        </Select>
        <Select name="assigneeId" label="Assignee" defaultValue={issue.assigneeId ?? ""}>
          <option value="">Unassigned</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </Select>
        <label className="block text-sm font-medium text-slate">
          Due date
          <input name="dueAt" type="date" defaultValue={issue.dueAt ?? ""} className={inputClass} />
        </label>
        {issue.type === "TASK" || issue.type === "BUG" || issue.type === "STORY" ? (
          <label className="block text-sm font-medium text-slate">
            Story points
            <input
              name="points"
              type="number"
              min={0}
              max={999}
              defaultValue={issue.points ?? ""}
              className={inputClass}
            />
          </label>
        ) : null}
      </div>
      <button type="submit" className={primaryButtonClass} disabled={pending}>
        {pending ? "Saving…" : "Save changes"}
      </button>
      {saved ? <p className="text-sm text-slate">Saved.</p> : null}
      <button type="button" className={rowQuietButtonClass} onClick={remove} disabled={pending}>
        Delete issue
      </button>
    </form>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-slate">{label}</dt>
      <dd className="mt-1 font-medium">{value}</dd>
    </div>
  );
}

function labelFor(value: string) {
  const labels: Record<string, string> = {
    TASK: "Task",
    BUG: "Bug",
    STORY: "Story",
    EPIC: "Epic",
    SUBTASK: "Subtask",
    LOW: "Low",
    MEDIUM: "Medium",
    HIGH: "High",
  };
  return labels[value] ?? value;
}

function Select({
  name,
  label,
  defaultValue,
  children,
}: {
  name: string;
  label: string;
  defaultValue: string;
  children: ReactNode;
}) {
  return (
    <label className="block text-sm font-medium text-slate">
      {label}
      <span className="relative mt-2 block">
        <select name={name} defaultValue={defaultValue} aria-label={label} className={selectClass}>
          {children}
        </select>
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-slate" aria-hidden="true">
          ▾
        </span>
      </span>
    </label>
  );
}
