import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { AppSidebar } from "@/components/app-sidebar";
import { requireCurrentUser } from "@/lib/auth";
import { AuthError } from "@/lib/errors";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh w-full flex-1 flex-col md:flex-row">
      <Suspense fallback={null}>
        <WorkspaceSidebar />
      </Suspense>
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
        <div className="w-full">{children}</div>
      </main>
    </div>
  );
}

async function WorkspaceSidebar() {
  await connection();

  try {
    const actor = await requireCurrentUser();
    return <AppSidebar user={{ name: actor.name, email: actor.email }} />;
  } catch (error) {
    if (error instanceof AuthError) {
      return null;
    }

    throw error;
  }
}
