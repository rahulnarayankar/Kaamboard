import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { AppSidebar } from "@/components/app-sidebar";
import { requireWorkspaceActor } from "@/lib/auth";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <WorkspaceShell>{children}</WorkspaceShell>
    </Suspense>
  );
}

async function WorkspaceShell({ children }: { children: ReactNode }) {
  await connection();
  const actor = await requireWorkspaceActor();

  return (
    <div className="flex min-h-dvh w-full flex-1 flex-col md:flex-row">
      <AppSidebar user={{ name: actor.name, email: actor.email }} />
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
        <div className="w-full">{children}</div>
      </main>
    </div>
  );
}
