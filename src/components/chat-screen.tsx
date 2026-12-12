import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { ChatAdd } from "@/components/chat-add";
import { ChatList } from "@/components/chat-list";
import { ChatSettings } from "@/components/chat-settings";
import { ChatThread } from "@/components/chat-thread";
import { getChatRoom, listChat } from "@/lib/chat";
import type { Actor } from "@/lib/auth";
import type { PrismaClient } from "@/generated/prisma/client";
import { AuthError } from "@/lib/errors";
import { canCreateTeam } from "@/lib/permissions";
import { presenceLabel, normalizePresence } from "@/lib/presence";

export async function ChatListPanel({ db, actor }: { db: PrismaClient; actor: Actor }) {
  const listed = await listChat(db, actor);
  const directs = listed.rooms
    .filter((room) => room.kind === "DIRECT" && room.peerId)
    .map((room) => ({
      id: room.peerId!,
      name: room.title,
      roomId: room.id,
      preview: room.preview,
      image: room.image,
      presenceStatus: room.peerPresence ?? "active",
    }));
  const directory = listed.people.map((person) => {
    const room = listed.rooms.find((item) => item.peerId === person.id);

    return {
      id: person.id,
      name: person.name,
      roomId: room?.id ?? null,
      preview: room?.preview ?? "Start a chat",
      image: person.image,
      presenceStatus: person.presenceStatus ?? "active",
    };
  });

  return (
    <ChatList
      directs={directs}
      directory={directory}
      teams={listed.rooms.filter((room) => room.kind === "TEAM")}
      selfId={actor.id}
      canCreateTeam={canCreateTeam(actor.role)}
    />
  );
}

export async function ChatConversation({
  db,
  actor,
  roomId,
}: {
  db: PrismaClient;
  actor: Actor;
  roomId: string;
}) {
  let thread: Awaited<ReturnType<typeof getChatRoom>> | null = null;
  let missing = false;

  try {
    thread = await getChatRoom(db, actor, roomId);
  } catch (error) {
    if (error instanceof AuthError && error.status === 404) {
      missing = true;
    } else {
      throw error;
    }
  }

  if (!thread) {
    return (
      <p className="m-auto max-w-xs px-6 text-center text-sm text-slate">
        {missing ? "That conversation was not found." : "Choose a person or team to start talking."}
      </p>
    );
  }

  const memberships = await db.membership.findMany({
    where: { workspaceId: actor.workspaceId, userId: { not: actor.id } },
    select: { user: { select: { id: true, name: true } } },
    orderBy: { user: { name: "asc" } },
  });
  const peerPresence = thread.room.kind === "DIRECT" ? normalizePresence(thread.room.peerPresence) : null;
  const subtitle =
    thread.room.kind === "DIRECT"
      ? presenceLabel(peerPresence ?? "active")
      : thread.members.map((member) => member.name).join(", ");
  const roomPeople =
    thread.members.length > 0
      ? thread.members.filter((member) => member.id !== actor.id)
      : memberships.map((membership) => membership.user);
  const profileUserId = thread.room.peerId ?? (roomPeople.length === 1 ? roomPeople[0].id : null);
  const tone = await db.user.findUnique({ where: { id: actor.id }, select: { messageTone: true } });

  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-ink/10 px-4">
        <Avatar name={thread.room.title} image={thread.room.image} presence={peerPresence} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold text-ink">{thread.room.title}</h2>
          {subtitle ? <p className="truncate text-xs text-slate">{subtitle}</p> : null}
        </div>
        <ChatSettings userId={profileUserId} others={profileUserId ? [] : roomPeople} />
        {thread.room.kind === "TEAM" ? (
          <ChatAdd
            roomId={thread.room.id}
            kind={thread.room.kind}
            title={thread.room.title}
            peerId={thread.room.peerId}
            memberIds={thread.members.map((member) => member.id)}
            people={memberships.map((membership) => membership.user)}
          />
        ) : null}
        <Link href="/chat" className="text-sm font-medium text-teal lg:hidden">
          All
        </Link>
      </header>
      <ChatThread roomId={thread.room.id} messages={thread.messages} currentUserId={actor.id} messageTone={tone?.messageTone ?? "chime"} />
    </>
  );
}
