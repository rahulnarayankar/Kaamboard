"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatWhen } from "@/lib/format";
import { postJson } from "@/lib/post-json";

export function NotificationList({
  notes,
  compact = false,
}: {
  notes: { id: string; body: string; createdAt: string; read: boolean; href: string }[];
  compact?: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  async function mark(id: string) {
    setPendingId(id);
    setError(null);
    const result = await postJson(`/api/notifications/${id}/read`, {});
    setPendingId(null);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    router.refresh();
  }

  if (notes.length === 0) {
    return (
      <div className="rounded-xl bg-canvas/80 px-4 py-6 text-center">
        <p className="text-sm font-medium text-ink">All caught up</p>
        <p className="mt-1 text-xs text-slate">No notifications right now.</p>
      </div>
    );
  }

  return (
    <div>
      {error ? (
        <p role="alert" className="mb-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <ul className={compact ? "divide-y divide-ink/10" : "grid gap-3"}>
        {notes.map((note) => (
          <li
            key={note.id}
            className={
              compact
                ? "py-3 first:pt-0 last:pb-0"
                : "flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate/20 bg-white px-4 py-3"
            }
          >
            <div className={`min-w-0 ${compact ? "" : "flex-1"}`}>
              <div className="flex items-start gap-2">
                {!note.read ? (
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-sky-500" aria-label="Unread" />
                ) : (
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-ink/10" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <Link
                    href={note.href}
                    className={`text-sm leading-5 ${note.read ? "font-medium text-ink" : "font-semibold text-ink"} hover:text-teal`}
                  >
                    {note.body}
                  </Link>
                  <p className="mt-1 text-xs text-slate">{formatWhen(note.createdAt)}</p>
                </div>
              </div>
            </div>
            {note.read ? null : (
              <button
                type="button"
                className={
                  compact
                    ? "mt-2 ml-4 text-xs font-semibold text-teal hover:text-ink disabled:opacity-60"
                    : "inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-ink/15 bg-white px-3 text-sm font-medium text-ink transition hover:bg-ink/5 disabled:opacity-60"
                }
                disabled={pendingId === note.id}
                onClick={() => void mark(note.id)}
              >
                {pendingId === note.id ? "Saving…" : "Mark read"}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
