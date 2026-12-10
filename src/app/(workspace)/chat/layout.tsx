import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { ChatListPanel } from "@/components/chat-screen";
import { ChatPanes } from "@/components/chat-list";
import { ChatListSkeleton } from "@/components/chat-skeletons";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";

export default function ChatLayout({ children }: { children: ReactNode }) {
  return (
    <ChatPanes
      list={
        <Suspense fallback={<ChatListSkeleton />}>
          <ChatListLoader />
        </Suspense>
      }
    >
      {children}
    </ChatPanes>
  );
}

async function ChatListLoader() {
  await connection();
  const actor = await requireCurrentUser();
  return <ChatListPanel db={getPrisma()} actor={actor} />;
}
