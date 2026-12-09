"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { inputClass, primaryButtonClass } from "@/components/screen";
import { postJson } from "@/lib/post-json";

type Person = { id: string; name: string };

export function ChatAdd({
  roomId,
  kind,
  title,
  peerId,
  memberIds,
  people,
}: {
  roomId: string;
  kind: "WORKSPACE" | "TEAM" | "DIRECT" | "GROUP";
  title: string;
  peerId: string | null;
  memberIds: string[];
  people: Person[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const addsHere = kind === "GROUP" || kind === "TEAM";
  const choices = people.filter((person) => (addsHere ? !memberIds.includes(person.id) : person.id !== peerId));

  useEffect(() => {
    if (!open) {
      return;
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const selected = form.getAll("memberIds").map(String);
    setPending(true);
    setError(null);

    const result = await postJson<{ room: { id: string } }>(
      addsHere ? `/api/chat/rooms/${roomId}/members` : "/api/chat/rooms",
      addsHere
        ? { memberIds: selected }
        : { name: String(form.get("name") ?? title), memberIds: peerId ? [peerId, ...selected] : selected },
    );

    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }

    setPending(false);
    setOpen(false);

    if (!addsHere) {
      router.push(`/chat/${result.data.room.id}`);
    }

    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        className="flex h-10 w-10 items-center justify-center rounded-full border border-ink/10 text-ink hover:bg-canvas"
        aria-label="Add people"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        <AddIcon />
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 px-4 py-10" onMouseDown={() => setOpen(false)}>
          <form
            role="dialog"
            aria-modal="true"
            aria-label="Add people"
            className="w-full max-w-md rounded-2xl bg-white p-6 text-ink shadow-lg"
            onMouseDown={(event) => event.stopPropagation()}
            onSubmit={onSubmit}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Add people</h2>
              <button type="button" className="text-sm font-medium text-slate" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
            {addsHere ? null : (
              <label className="mt-4 block text-sm font-medium text-slate">
                Group name
                <input name="name" required defaultValue={title} maxLength={80} className={inputClass} />
              </label>
            )}
            {choices.length === 0 ? (
              <p className="mt-4 text-sm text-slate">Everyone here is already in this chat.</p>
            ) : (
              <fieldset className="mt-4 grid max-h-64 gap-2 overflow-y-auto">
                <legend className="sr-only">People</legend>
                {choices.map((person) => (
                  <label key={person.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-canvas">
                    <input type="checkbox" name="memberIds" value={person.id} className="size-4 accent-teal" />
                    <Avatar name={person.name} size="sm" />
                    <span className="text-sm font-medium">{person.name}</span>
                  </label>
                ))}
              </fieldset>
            )}
            {error ? (
              <p role="alert" className="mt-3 text-sm text-red-700">
                {error}
              </p>
            ) : null}
            {choices.length > 0 ? (
              <button type="submit" className={`${primaryButtonClass} mt-4`} disabled={pending}>
                {pending ? "Adding…" : "Add"}
              </button>
            ) : null}
          </form>
        </div>
      ) : null}
    </>
  );
}

function AddIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8" r="3" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3.5 18.5c.7-2.6 2.8-4 5.5-4 1.2 0 2.3.3 3.2.9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M17 11v6M14 14h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
