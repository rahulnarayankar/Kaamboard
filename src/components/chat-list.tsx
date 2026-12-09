"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { ChatSettings } from "@/components/chat-settings";
import { DialogCloseButton } from "@/components/dialog-close-button";
import { inputClass, primaryButtonClass } from "@/components/screen";
import { postJson } from "@/lib/post-json";

type Person = { id: string; name: string; roomId: string | null; preview: string; image: string | null };
type Room = { id: string; title: string; preview: string; image?: string | null };

export function ChatPanes({ list, children }: { list: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  const open = /^\/chat\/[^/]+/.test(pathname);

  return (
    <div className="flex h-[calc(100dvh-7.5rem)] overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-sm sm:h-[calc(100dvh-4rem)]">
      <aside className={`w-full shrink-0 border-r border-ink/10 lg:w-80 ${open ? "hidden lg:block" : "block"}`}>{list}</aside>
      <section className={`min-w-0 flex-1 flex-col ${open ? "flex" : "hidden lg:flex"}`}>{children}</section>
    </div>
  );
}

export function ChatList({
  people,
  teams,
  selfId,
  canCreateTeam = false,
}: {
  people: Person[];
  teams: Room[];
  selfId: string;
  canCreateTeam?: boolean;
}) {
  const pathname = usePathname();
  const currentId = pathname.startsWith("/chat/") ? pathname.slice("/chat/".length) : "";

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-ink/10 px-4">
        <h2 className="text-base font-semibold text-ink">Chat</h2>
        <ChatSettings userId={selfId} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto py-2">
        <Section title="People">
          {people.length === 0 ? <p className="px-4 py-2 text-sm text-slate">No one else is in this workspace yet.</p> : null}
          {people.map((person) =>
            person.roomId ? (
              <RoomLink
                key={person.id}
                room={{ id: person.roomId, title: person.name, preview: person.preview, image: person.image }}
                current={person.roomId === currentId}
              />
            ) : (
              <PersonButton key={person.id} person={person} />
            ),
          )}
        </Section>
        <Section
          title="Teams"
          action={canCreateTeam ? <NewTeamButton people={people.map((person) => ({ id: person.id, name: person.name }))} /> : null}
        >
          {teams.length === 0 ? <p className="px-4 py-2 text-sm text-slate">You are not on a team yet.</p> : null}
          {teams.map((room) => (
            <RoomLink key={room.id} room={room} current={room.id === currentId} />
          ))}
        </Section>
      </div>
    </div>
  );
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-2">
      <div className="flex items-center justify-between gap-2 px-4 py-1">
        <p className="text-xs font-medium tracking-wide text-slate uppercase">{title}</p>
        {action}
      </div>
      <ul>{children}</ul>
    </section>
  );
}

function NewTeamButton({ people }: { people: { id: string; name: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(true);
    setError(null);
    const result = await postJson<{ team: { id: string; name: string; roomId: string } }>("/api/teams", {
      name: data.get("name"),
      memberIds: data.getAll("memberIds").filter((value): value is string => typeof value === "string"),
    });

    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }

    setPending(false);
    setOpen(false);
    router.push(`/chat/${result.data.team.roomId}`);
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        className="text-xs font-semibold text-teal hover:text-ink"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        New
      </button>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 px-4 py-10"
          onMouseDown={() => setOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label="New team"
            className="w-full max-w-md rounded-2xl bg-white p-6 text-ink shadow-lg"
            onMouseDown={(event) => event.stopPropagation()}
            onSubmit={onSubmit}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">New team</h2>
              <DialogCloseButton onClick={() => setOpen(false)} />
            </div>
            {error ? (
              <p role="alert" className="mt-3 text-sm text-red-700">
                {error}
              </p>
            ) : null}
            <label className="mt-4 block text-sm font-medium text-slate">
              Team name
              <input name="name" required maxLength={80} placeholder="Engineering" className={inputClass} />
            </label>
            {people.length > 0 ? (
              <fieldset className="mt-4 grid max-h-64 gap-2 overflow-y-auto">
                <legend className="text-sm font-medium text-slate">People</legend>
                {people.map((person) => (
                  <label key={person.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-canvas">
                    <input type="checkbox" name="memberIds" value={person.id} className="size-4 accent-teal" />
                    <Avatar name={person.name} size="sm" />
                    <span className="text-sm font-medium">{person.name}</span>
                  </label>
                ))}
              </fieldset>
            ) : (
              <p className="mt-4 text-sm text-slate">You will be the first member. Invite people from People later.</p>
            )}
            <button type="submit" className={`${primaryButtonClass} mt-4`} disabled={pending}>
              {pending ? "Creating…" : "Create team"}
            </button>
          </form>
        </div>
      ) : null}
    </>
  );
}

function RoomLink({ room, current }: { room: Room; current: boolean }) {
  return (
    <li>
      <Link
        href={`/chat/${room.id}`}
        aria-current={current ? "page" : undefined}
        className={`flex items-center gap-3 px-4 py-2.5 ${current ? "bg-teal/10" : "hover:bg-canvas"}`}
      >
        <Avatar name={room.title} image={room.image} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-ink">{room.title}</span>
          <span className="block truncate text-xs text-slate">{room.preview}</span>
        </span>
      </Link>
    </li>
  );
}

function PersonButton({ person }: { person: Person }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function open() {
    setPending(true);
    const result = await postJson<{ room: { id: string } }>("/api/chat/rooms", { userId: person.id });
    setPending(false);

    if (result.ok) {
      router.push(`/chat/${result.data.room.id}`);
      router.refresh();
    }
  }

  return (
    <li>
      <button
        type="button"
        onClick={() => void open()}
        disabled={pending}
        className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-canvas disabled:opacity-60"
      >
        <Avatar name={person.name} image={person.image} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-ink">{person.name}</span>
          <span className="block truncate text-xs text-slate">{pending ? "Opening…" : person.preview}</span>
        </span>
      </button>
    </li>
  );
}
