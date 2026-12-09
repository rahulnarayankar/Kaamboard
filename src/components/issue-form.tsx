"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { inputClass, primaryButtonClass, selectClass } from "@/components/screen";
import { postJson } from "@/lib/post-json";

type Person = { id: string; name: string };

export function IssueForm({
  projectId,
  members,
  onCreated,
}: {
  projectId: string;
  members: Person[];
  onCreated?: (issue: { number: number }) => void;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(true);
    setError(null);

    const assignee = data.get("assigneeId");
    const dueAt = data.get("dueAt");
    const result = await postJson<{ issue: { number: number } }>(`/api/projects/${projectId}/issues`, {
      title: data.get("title"),
      description: data.get("description"),
      type: data.get("type"),
      priority: data.get("priority"),
      points: pointsValue(data.get("points")),
      assigneeId: typeof assignee === "string" && assignee ? assignee : null,
      dueAt: typeof dueAt === "string" && dueAt ? dueAt : null,
    });

    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }

    form.reset();
    setPending(false);

    if (onCreated) {
      onCreated(result.data.issue);
      router.refresh();
      return;
    }

    router.push(`/projects/${projectId}/issues/${result.data.issue.number}`);
    router.refresh();
  }

  return (
    <form className="mt-4 grid gap-4" onSubmit={onSubmit}>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <Field label="Title" name="title">
        <input id="issue-title" name="title" required className={inputClass} />
      </Field>
      <Field label="Description" name="description">
        <textarea id="issue-description" name="description" rows={3} className={`${inputClass} py-3`} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Choice name="type" label="Type" defaultValue="TASK">
          <option value="TASK">Task</option>
          <option value="BUG">Bug</option>
          <option value="STORY">Story</option>
          <option value="EPIC">Epic</option>
        </Choice>
        <Choice name="priority" label="Priority" defaultValue="MEDIUM">
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
        </Choice>
        <Choice name="assigneeId" label="Assignee" defaultValue="">
          <option value="">Unassigned</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </Choice>
        <Field label="Due date" name="dueAt">
          <input id="issue-dueAt" name="dueAt" type="date" className={inputClass} />
        </Field>
        <Field label="Story points" name="points">
          <input id="issue-points" name="points" type="number" min={0} max={999} className={inputClass} />
        </Field>
      </div>
      <button type="submit" className={primaryButtonClass} disabled={pending}>
        {pending ? "Creating…" : "Create issue"}
      </button>
    </form>
  );
}

function pointsValue(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || value === "") {
    return null;
  }

  return Number(value);
}

function Field({ label, name, children }: { label: string; name: string; children: ReactNode }) {
  return (
    <label className="block text-sm font-medium text-slate" htmlFor={`issue-${name}`}>
      {label}
      {children}
    </label>
  );
}

function Choice({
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
