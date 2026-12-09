import { Suspense } from "react";
import { connection } from "next/server";
import { ChatConversation } from "@/components/chat-screen";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";

export const metadata = {
  title: "Chat · Kaamboard",
};

export default function ChatRoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  return (
    <Suspense fallback={null}>
      <ChatRoomPanel params={params} />
    </Suspense>
  );
}

async function ChatRoomPanel({ params }: { params: Promise<{ roomId: string }> }) {
  await connection();
  const { roomId } = await params;

  let actor: Awaited<ReturnType<typeof requireCurrentUser>>;

  try {
    actor = await requireCurrentUser();
  } catch (error) {
    if (error instanceof AuthError) {
      return null;
    }

    throw error;
  }

  return <ChatConversation db={getPrisma()} actor={actor} roomId={roomId} />;
}
