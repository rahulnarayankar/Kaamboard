import { connection } from "next/server";
import { ChatConversation } from "@/components/chat-screen";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";

export const metadata = {
  title: "Chat · Kaamboard",
};

export default async function ChatRoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  await connection();
  const { roomId } = await params;
  const actor = await requireCurrentUser();

  return <ChatConversation db={getPrisma()} actor={actor} roomId={roomId} />;
}
