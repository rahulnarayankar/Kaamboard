import { Suspense } from "react";
import { connection } from "next/server";
import { PageHeading, PageLoading } from "@/components/account-frame";
import { MyWorkBoard } from "@/components/my-work-board";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { listMyWork } from "@/lib/my-work";
import { listNotifications } from "@/lib/notifications";
import { canViewWorkspace } from "@/lib/permissions";

export const metadata = {
  title: "My work · Kaamboard",
};

export default function MyWorkPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading your work…" shape="work" />}>
      <MyWorkPanel />
    </Suspense>
  );
}

async function MyWorkPanel() {
  await connection();

  const actor = await requireCurrentUser();
  const allowed = canViewWorkspace(actor.role);
  const db = getPrisma();
  const groups = allowed ? await listMyWork(db, actor) : [];
  const notes = allowed ? await listNotifications(db, actor) : [];
  const openCount = groups
    .filter((group) => group.id !== "done")
    .reduce((sum, group) => sum + group.issues.length, 0);

  return (
    <>
      <PageHeading
        title="My work"
        action={
          <p className="text-sm text-slate">
            {openCount} open · {notes.filter((note) => !note.read).length} unread
          </p>
        }
      />
      <MyWorkBoard groups={groups} notes={notes} />
    </>
  );
}
