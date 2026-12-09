import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { SignedOut } from "@/components/account-frame";
import { ChatShell } from "@/components/chat-screen";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";

export default function ChatLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <ChatLayoutPanel>{children}</ChatLayoutPanel>
    </Suspense>
  );
}

async function ChatLayoutPanel({ children }: { children: ReactNode }) {
  await connection();

  let actor: Awaited<ReturnType<typeof requireCurrentUser>>;

  try {
    actor = await requireCurrentUser();
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <>
          <SignedOut label="Chat" title="You are not signed in" lede="Sign in to talk with your workspace." />
          <div hidden>{children}</div>
        </>
      );
    }

    throw error;
  }

  return (
    <ChatShell db={getPrisma()} actor={actor}>
      {children}
    </ChatShell>
  );
}
