import { Suspense } from "react";
import { connection } from "next/server";
import { ChatConversation } from "@/components/chat-screen";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";

export const metadata = {
  title: "Chat · Kaamboard",
};

export default function ChatRoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  // Null fallback keeps the previous room visible in ChatPanes while this streams in.
  return (
    <Suspense fallback={null}>
      <ChatRoomLoader params={params} />
    </Suspense>
  );
}

async function ChatRoomLoader({ params }: { params: Promise<{ roomId: string }> }) {
  await connection();
  const { roomId } = await params;
  const actor = await requireCurrentUser();

  return <ChatConversation db={getPrisma()} actor={actor} roomId={roomId} />;
}
