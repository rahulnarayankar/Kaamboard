import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AccountFrame, PageHeading, PageLoading, SignedOut } from "@/components/account-frame";
import { LogoutButton } from "@/components/logout-button";
import { NotificationList } from "@/components/notification-list";
import { cardClass } from "@/components/screen";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { formatDay } from "@/lib/format";
import { listMyWork } from "@/lib/my-work";
import { listNotifications } from "@/lib/notifications";
import { canViewWorkspace } from "@/lib/permissions";

export const metadata = {
  title: "My work · Kaamboard",
};

export default function MyWorkPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading your work…" current="my-work" shape="work" />}>
      <MyWorkPanel />
    </Suspense>
  );
}

async function MyWorkPanel() {
  await connection();

  let actor: Awaited<ReturnType<typeof requireCurrentUser>>;

  try {
    actor = await requireCurrentUser();
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <SignedOut label="My work" title="You are not signed in" lede="Sign in to see the work assigned to you." />
      );
    }

    throw error;
  }

  const allowed = canViewWorkspace(actor.role);
  const db = getPrisma();
  const groups = allowed ? await listMyWork(db, actor) : [];
  const notes = allowed ? await listNotifications(db, actor) : [];

  return (
    <AccountFrame nav current="my-work" action={<LogoutButton variant="header" />}>
      <PageHeading title="My work" />
      <section className={`${cardClass} mt-6 p-5 sm:p-6`}>
        <h2 className="text-lg font-semibold">Notifications</h2>
        <NotificationList notes={notes} />
      </section>
      {groups.length === 0 ? (
        <section className={`${cardClass} mt-4 p-5 sm:p-6`}>
          <p className="text-sm text-slate">Nothing is assigned to you.</p>
        </section>
      ) : (
        groups.map((group) => (
          <section key={group.id} className={`${cardClass} mt-4 p-5 sm:p-6`}>
            <h2 className="text-lg font-semibold">
              {group.title}
              <span className="ml-2 text-sm font-medium text-slate">{group.issues.length}</span>
            </h2>
            <ul className="mt-4 grid gap-3">
              {group.issues.map((issue) => (
                <li key={issue.id}>
                  <Link
                    href={`/projects/${issue.projectId}/issues/${issue.number}`}
                    className="block rounded-2xl border border-slate/20 bg-white px-4 py-3"
                  >
                    <p className="text-sm text-slate">
                      {issue.projectKey}-{issue.number}
                    </p>
                    <h3 className="mt-1 text-base font-semibold">{issue.title}</h3>
                    <p className="mt-1 text-sm text-slate">
                      {issue.projectName}
                      {" · "}
                      {issue.status}
                      {issue.dueAt ? ` · Due ${formatDay(issue.dueAt)}` : ""}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </AccountFrame>
  );
}
