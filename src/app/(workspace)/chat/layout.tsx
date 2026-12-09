import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { ChatShell } from "@/components/chat-screen";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";

export default function ChatLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <ChatLayoutPanel>{children}</ChatLayoutPanel>
    </Suspense>
  );
}

async function ChatLayoutPanel({ children }: { children: ReactNode }) {
  await connection();
  const actor = await requireCurrentUser();

  return (
    <ChatShell db={getPrisma()} actor={actor}>
      {children}
    </ChatShell>
  );
}
