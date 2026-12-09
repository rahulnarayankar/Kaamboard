import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AccountFrame, PageHeading, PageLoading, SignedOut } from "@/components/account-frame";
import { IssueActivity } from "@/components/issue-activity";
import { IssueAttachments } from "@/components/issue-attachments";
import { IssueComments } from "@/components/issue-comments";
import { IssueBreakdown } from "@/components/issue-breakdown";
import { IssueEditor } from "@/components/issue-editor";
import { cardClass, headerButtonClass } from "@/components/screen";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { getIssue } from "@/lib/issues";
import { canEditIssues } from "@/lib/permissions";

export const metadata = {
  title: "Issue · Kaamboard",
};

export default function IssuePage({ params }: { params: Promise<{ id: string; number: string }> }) {
  return (
    <Suspense fallback={<PageLoading label="Loading issue…" shape="thread" />}>
      <IssuePanel params={params} />
    </Suspense>
  );
}

async function IssuePanel({ params }: { params: Promise<{ id: string; number: string }> }) {
  await connection();
  const { id, number } = await params;
  const parsed = Number(number);

  let actor: Awaited<ReturnType<typeof requireCurrentUser>>;

  try {
    actor = await requireCurrentUser();
  } catch (error) {
    if (error instanceof AuthError) {
      return <SignedOut label="Issue" title="You are not signed in" lede="Sign in to open this issue." />;
    }

    throw error;
  }

  if (!Number.isInteger(parsed) || parsed < 1) {
    return <Missing user={{ name: actor.name, email: actor.email }} />;
  }

  let result: Awaited<ReturnType<typeof getIssue>>;

  try {
    result = await getIssue(getPrisma(), actor, id, parsed);
  } catch (error) {
    if (error instanceof AuthError && error.status === 404) {
      return <Missing user={{ name: actor.name, email: actor.email }} />;
    }

    throw error;
  }

  const canEdit = canEditIssues(result.role);
  const { issue } = result;

  return (
    <AccountFrame nav current="projects" user={{ name: actor.name, email: actor.email }}>
      <PageHeading
        title={`${result.project.key}-${issue.number} ${issue.title}`}
        action={
          <Link href={`/projects/${result.project.id}/issues`} className={headerButtonClass}>
            All issues
          </Link>
        }
      />
      <section className={`${cardClass} mt-6 p-6 sm:p-8`}>
        <h2 className="text-lg font-semibold">Details</h2>
        <IssueEditor
          projectId={result.project.id}
          issue={issue}
          statuses={result.statuses}
          members={result.members}
          epics={result.epics}
          canEdit={canEdit}
        />
      </section>
      {issue.type === "EPIC" || issue.type === "TASK" || issue.type === "BUG" || issue.type === "STORY" ? (
        <section className={`${cardClass} mt-4 p-6 sm:p-8`}>
          <h2 className="text-lg font-semibold">{issue.type === "EPIC" ? "Issues in this epic" : "Subtasks"}</h2>
          <IssueBreakdown
            projectId={result.project.id}
            projectKey={result.project.key}
            parentId={issue.id}
            canEdit={canEdit}
            mode={issue.type === "EPIC" ? "epic" : "work"}
            items={issue.children}
          />
        </section>
      ) : null}
      <section className={`${cardClass} mt-4 p-6 sm:p-8`}>
        <h2 className="text-lg font-semibold">Comments</h2>
        <IssueComments issueId={issue.id} canEdit={canEdit} comments={issue.comments} />
      </section>
      <section className={`${cardClass} mt-4 p-6 sm:p-8`}>
        <h2 className="text-lg font-semibold">Activity</h2>
        <IssueActivity entries={issue.activities} />
      </section>
      <section className={`${cardClass} mt-4 p-6 sm:p-8`}>
        <h2 className="text-lg font-semibold">Files</h2>
        <IssueAttachments issueId={issue.id} canEdit={canEdit} files={issue.attachments} />
      </section>
    </AccountFrame>
  );
}

function Missing({ user }: { user: { name: string; email: string } }) {
  return (
    <AccountFrame nav current="projects" user={user}>
      <p className="text-sm font-medium text-slate">Issue</p>
      <section className={`${cardClass} mt-4 p-6 sm:p-8`}>
        <h1 className="text-2xl font-semibold tracking-tight">Issue not found</h1>
        <p className="mt-2 text-base leading-7 text-slate">This issue is not available to you.</p>
        <Link className="mt-6 inline-block text-sm font-medium text-slate underline decoration-teal underline-offset-4" href="/projects">
          Back to projects
        </Link>
      </section>
    </AccountFrame>
  );
}
