"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { rowQuietButtonClass } from "@/components/screen";
import { formatWhen } from "@/lib/format";
import { postJson } from "@/lib/post-json";

export function NotificationList({
  notes,
}: {
  notes: { id: string; body: string; createdAt: string; read: boolean; href: string }[];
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
    return <p className="mt-4 text-sm text-slate">No notifications.</p>;
  }

  return (
    <div className="mt-4">
      {error ? (
        <p role="alert" className="mb-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <ul className="grid gap-3">
        {notes.map((note) => (
          <li key={note.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate/20 bg-white px-4 py-3">
            <div className="min-w-0">
              <Link href={note.href} className="text-sm font-medium text-ink">
                {note.body}
              </Link>
              <p className="mt-1 text-sm text-slate">
                {formatWhen(note.createdAt)}
                {note.read ? " · Read" : ""}
              </p>
            </div>
            {note.read ? null : (
              <button type="button" className={rowQuietButtonClass} disabled={pendingId === note.id} onClick={() => void mark(note.id)}>
                {pendingId === note.id ? "Saving…" : "Mark read"}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
