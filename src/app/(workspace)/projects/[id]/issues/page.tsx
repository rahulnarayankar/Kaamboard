import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AccountFrame, PageHeading, PageLoading, SignedOut } from "@/components/account-frame";
import { IssueForm } from "@/components/issue-form";
import { ProjectLinks } from "@/components/project-links";
import { ProjectNav } from "@/components/project-nav";
import { cardClass } from "@/components/screen";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { formatWhen, isOverdue } from "@/lib/format";
import { listIssues } from "@/lib/issues";
import { canEditIssues } from "@/lib/permissions";

export const metadata = {
  title: "Issues · Kaamboard",
};

export default function IssuesPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageLoading label="Loading issues…" shape="board" />}>
      <IssuesPanel params={params} />
    </Suspense>
  );
}

async function IssuesPanel({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  let actor: Awaited<ReturnType<typeof requireCurrentUser>>;

  try {
    actor = await requireCurrentUser();
  } catch (error) {
    if (error instanceof AuthError) {
      return <SignedOut label="Issues" title="You are not signed in" lede="Sign in to see issues." />;
    }

    throw error;
  }

  let result: Awaited<ReturnType<typeof listIssues>>;

  try {
    result = await listIssues(getPrisma(), actor, id);
  } catch (error) {
    if (error instanceof AuthError && error.status === 404) {
      return (
        <AccountFrame nav current="projects" user={{ name: actor.name, email: actor.email }}>
          <p className="text-sm font-medium text-slate">Issues</p>
          <section className={`${cardClass} mt-4 p-6 sm:p-8`}>
            <h1 className="text-2xl font-semibold tracking-tight">Project not found</h1>
            <p className="mt-2 text-base leading-7 text-slate">This project is not available to you.</p>
            <Link className="mt-6 inline-block text-sm font-medium text-slate underline decoration-teal underline-offset-4" href="/projects">
              Back to projects
            </Link>
          </section>
        </AccountFrame>
      );
    }

    throw error;
  }

  const canEdit = canEditIssues(result.role);

  return (
    <AccountFrame nav current="projects" user={{ name: actor.name, email: actor.email }}>
      <PageHeading
        title={result.project.name}
        action={<ProjectNav projectId={result.project.id} current="issues" />}
      />
      <ProjectLinks figmaUrl={result.project.figmaUrl} teamName={result.project.teamName} />
      {canEdit ? (
        <section className={`${cardClass} mt-6 p-6 sm:p-8`}>
          <h2 className="text-lg font-semibold">New issue</h2>
          <IssueForm projectId={result.project.id} members={result.members} />
        </section>
      ) : null}
      <section className="mt-6 grid grid-cols-1 items-start gap-4 md:grid-cols-2 lg:grid-cols-4">
        {result.statuses.map((status) => {
          const issues = result.issues.filter((issue) => issue.status.id === status.id);

          return (
            <div key={status.id} className={`${cardClass} flex flex-col p-4`}>
              <h2 className="text-base font-semibold">
                {status.name}
                <span className="ml-2 text-sm font-medium text-slate">{issues.length}</span>
              </h2>
              {issues.length === 0 ? (
                <p className="mt-4 text-sm text-slate">Nothing here.</p>
              ) : (
                <ul className="mt-4 flex flex-col gap-3">
                  {issues.map((issue) => (
                    <li key={issue.id}>
                      <Link
                        href={`/projects/${result.project.id}/issues/${issue.number}`}
                        className="block rounded-2xl border border-slate/15 bg-white p-4 shadow-sm"
                      >
                        <p className="text-sm font-medium text-slate">
                          {result.project.key}-{issue.number}
                        </p>
                        <h3 className="mt-1 text-lg font-semibold leading-6">{issue.title}</h3>
                        <p className="mt-2 text-sm text-slate">
                          {issue.status.category === "TODO" ? "Created" : "Moved"}{" "}
                          {formatWhen(issue.status.category === "TODO" ? issue.createdAt : issue.statusChangedAt)}
                        </p>
                        <p className="mt-3 text-sm text-slate">
                          {issue.type === "BUG"
                            ? "Bug"
                            : issue.type === "STORY"
                              ? "Story"
                              : issue.type === "EPIC"
                                ? "Epic"
                                : issue.type === "SUBTASK"
                                  ? "Subtask"
                                  : "Task"}
                          {" · "}
                          {issue.priority === "HIGH" ? "High" : issue.priority === "LOW" ? "Low" : "Medium"}
                          {issue.points != null ? ` · ${issue.points} ${issue.points === 1 ? "point" : "points"}` : ""}
                          {issue.assignee ? ` · ${issue.assignee.name}` : ""}
                          {issue.dueAt ? ` · Due ${issue.dueAt}` : ""}
                          {isOverdue(issue.dueAt, issue.status.category) ? (
                            <span className="font-medium text-red-700"> · Overdue</span>
                          ) : null}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </section>
    </AccountFrame>
  );
}
