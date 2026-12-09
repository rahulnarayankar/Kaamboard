"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { inputClass, primaryButtonClass } from "@/components/screen";
import { postJson } from "@/lib/post-json";
import { useRouter } from "next/navigation";

type Child = {
  id: string;
  number: number;
  title: string;
  points: number | null;
  status: string;
};

export function IssueBreakdown({
  projectId,
  projectKey,
  parentId,
  canEdit,
  mode,
  items,
}: {
  projectId: string;
  projectKey: string;
  parentId: string;
  canEdit: boolean;
  mode: "epic" | "work";
  items: Child[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const title = new FormData(form).get("title");
    setPending(true);
    setError(null);
    const result = await postJson(`/api/projects/${projectId}/issues`, {
      title,
      type: "SUBTASK",
      parentId,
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
    <div className="mt-4 grid gap-3">
      {items.length === 0 ? (
        <p className="text-sm text-slate">{mode === "epic" ? "No issues in this epic yet." : "No subtasks yet."}</p>
      ) : (
        <ul className="grid gap-2">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={`/projects/${projectId}/issues/${item.number}`}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded-2xl border border-slate/15 bg-white px-4 py-3"
              >
                <span>
                  <span className="text-sm font-medium text-slate">
                    {projectKey}-{item.number}
                  </span>
                  <span className="mt-1 block font-medium">{item.title}</span>
                </span>
                <span className="text-sm text-slate">
                  {item.status}
                  {item.points != null ? ` · ${item.points} ${item.points === 1 ? "point" : "points"}` : ""}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {canEdit && mode === "work" ? (
        <form className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end" onSubmit={onSubmit}>
          <label className="block text-sm font-medium text-slate">
            New subtask
            <input name="title" required placeholder="What needs doing?" className={inputClass} />
          </label>
          <button type="submit" className={primaryButtonClass} disabled={pending}>
            {pending ? "Adding…" : "Add subtask"}
          </button>
          {error ? (
            <p role="alert" className="text-sm text-red-700 sm:col-span-2">
              {error}
            </p>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}
