"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { ChatSettings } from "@/components/chat-settings";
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
  groups,
  everyone,
  selfId,
}: {
  people: Person[];
  teams: Room[];
  groups: Room[];
  everyone: Room | null;
  selfId: string;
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
        {everyone ? <RoomLink room={everyone} current={everyone.id === currentId} /> : null}
        <Section title="People">
          {people.length === 0 ? <p className="px-4 py-2 text-sm text-slate">No one else is in this workspace yet.</p> : null}
          {people.map((person) =>
            person.roomId ? (
              <RoomLink
                key={person.id}
                room={{ id: person.roomId, title: person.name, preview: person.preview }}
                current={person.roomId === currentId}
              />
            ) : (
              <PersonButton key={person.id} person={person} />
            ),
          )}
        </Section>
        <Section title="Teams">
          {teams.length === 0 ? <p className="px-4 py-2 text-sm text-slate">You are not on a team yet.</p> : null}
          {teams.map((room) => (
            <RoomLink key={room.id} room={room} current={room.id === currentId} />
          ))}
        </Section>
        {groups.length > 0 ? (
          <Section title="Groups">
            {groups.map((room) => (
              <RoomLink key={room.id} room={room} current={room.id === currentId} />
            ))}
          </Section>
        ) : null}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-2">
      <p className="px-4 py-1 text-xs font-medium tracking-wide text-slate uppercase">{title}</p>
      <ul>{children}</ul>
    </section>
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
