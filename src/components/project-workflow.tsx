"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { inputClass, primaryButtonClass, rowQuietButtonClass, selectClass } from "@/components/screen";
import { sendJson } from "@/lib/post-json";

const categories = [
  { id: "TODO", label: "To do" },
  { id: "IN_PROGRESS", label: "In progress" },
  { id: "IN_TESTING", label: "In testing" },
  { id: "DONE", label: "Done" },
] as const;

type Category = (typeof categories)[number]["id"];

type Status = {
  id: string;
  name: string;
  category: Category;
  issueCount: number;
};

export function ProjectWorkflow({ projectId, statuses }: { projectId: string; statuses: Status[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [moveTo, setMoveTo] = useState("");

  async function run(request: Promise<{ ok: boolean; error?: string }>) {
    setPending(true);
    setError(null);
    const result = await request;
    setPending(false);

    if (!result.ok) {
      setError(result.error ?? "Something went wrong.");
      return;
    }

    setRemoving(null);
    setMoveTo("");
    router.refresh();
  }

  async function addStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(true);
    setError(null);
    const result = await sendJson(`/api/projects/${projectId}/statuses`, "POST", {
      name: data.get("name"),
      category: data.get("category"),
    });
    setPending(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    form.reset();
    router.refresh();
  }

  return (
    <div className="mt-4 grid gap-4">
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <p className="text-sm leading-6 text-slate">
        This order is the board. Keep one To do status and one Done status. Removing a status asks where its issues should go.
      </p>
      <ul className="grid gap-4">
        {statuses.map((status, index) => (
          <li key={status.id} className="border-t border-slate/15 pt-4">
            <form
              className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_11rem_auto] lg:items-end"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void run(
                  sendJson(`/api/projects/${projectId}/statuses/${status.id}`, "PATCH", {
                    name: data.get("name"),
                    category: data.get("category"),
                  }),
                );
              }}
            >
              <label className="block text-sm font-medium text-slate" htmlFor={`status-name-${status.id}`}>
                Name
                <input
                  id={`status-name-${status.id}`}
                  name="name"
                  required
                  defaultValue={status.name}
                  className={inputClass}
                />
              </label>
              <label className="block text-sm font-medium text-slate" htmlFor={`status-category-${status.id}`}>
                Column
                <span className="relative mt-2 block">
                  <select
                    id={`status-category-${status.id}`}
                    name="category"
                    defaultValue={status.category}
                    className={selectClass}
                  >
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.label}
                      </option>
                    ))}
                  </select>
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-slate" aria-hidden="true">
                    ▾
                  </span>
                </span>
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="submit" className={rowQuietButtonClass} disabled={pending}>
                  Save
                </button>
                <button
                  type="button"
                  className={rowQuietButtonClass}
                  disabled={pending || index === 0}
                  onClick={() =>
                    void run(sendJson(`/api/projects/${projectId}/statuses/${status.id}`, "PATCH", { direction: "up" }))
                  }
                >
                  Up
                </button>
                <button
                  type="button"
                  className={rowQuietButtonClass}
                  disabled={pending || index === statuses.length - 1}
                  onClick={() =>
                    void run(sendJson(`/api/projects/${projectId}/statuses/${status.id}`, "PATCH", { direction: "down" }))
                  }
                >
                  Down
                </button>
                <button
                  type="button"
                  className={rowQuietButtonClass}
                  disabled={pending}
                  onClick={() => {
                    setError(null);
                    if (status.issueCount === 0) {
                      void run(sendJson(`/api/projects/${projectId}/statuses/${status.id}`, "DELETE", {}));
                      return;
                    }
                    setRemoving(status.id);
                    setMoveTo(statuses.find((item) => item.id !== status.id)?.id ?? "");
                  }}
                >
                  Remove
                </button>
              </div>
            </form>
            <p className="mt-2 text-sm text-slate">
              {status.issueCount} {status.issueCount === 1 ? "issue" : "issues"}
            </p>
            {removing === status.id ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,16rem)_auto] sm:items-end">
                <label className="block text-sm font-medium text-slate" htmlFor={`move-${status.id}`}>
                  Move issues to
                  <span className="relative mt-2 block">
                    <select
                      id={`move-${status.id}`}
                      className={selectClass}
                      value={moveTo}
                      onChange={(event) => setMoveTo(event.target.value)}
                    >
                      {statuses
                        .filter((item) => item.id !== status.id)
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                    </select>
                    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-slate" aria-hidden="true">
                      ▾
                    </span>
                  </span>
                </label>
                <button
                  type="button"
                  className={primaryButtonClass}
                  disabled={pending || !moveTo}
                  onClick={() =>
                    void run(
                      sendJson(`/api/projects/${projectId}/statuses/${status.id}`, "DELETE", { moveToId: moveTo }),
                    )
                  }
                >
                  Move and remove
                </button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      <form className="grid gap-3 border-t border-slate/15 pt-4 lg:grid-cols-[minmax(0,1fr)_11rem_auto] lg:items-end" onSubmit={addStatus}>
        <label className="block text-sm font-medium text-slate" htmlFor="new-status-name">
          New status
          <input id="new-status-name" name="name" required className={inputClass} placeholder="Review" />
        </label>
        <label className="block text-sm font-medium text-slate" htmlFor="new-status-category">
          Column
          <span className="relative mt-2 block">
            <select id="new-status-category" name="category" defaultValue="IN_PROGRESS" className={selectClass}>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.label}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-slate" aria-hidden="true">
              ▾
            </span>
          </span>
        </label>
        <button type="submit" className={primaryButtonClass} disabled={pending}>
          Add status
        </button>
      </form>
    </div>
  );
}
