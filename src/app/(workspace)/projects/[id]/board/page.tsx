import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AccountFrame, PageHeading, PageLoading, SignedOut } from "@/components/account-frame";
import { IssueBoard } from "@/components/issue-board";
import { ProjectLinks } from "@/components/project-links";
import { ProjectNav } from "@/components/project-nav";
import { cardClass } from "@/components/screen";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { formatDateRange, formatWhen, isOverdue } from "@/lib/format";
import { listIssues } from "@/lib/issues";
import { canEditIssues } from "@/lib/permissions";
import { listSprints } from "@/lib/sprints";

export const metadata = {
  title: "Board · Kaamboard",
};

export default function BoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ assignee?: string; type?: string; priority?: string }>;
}) {
  return (
    <Suspense fallback={<PageLoading label="Loading board…" shape="board" />}>
      <BoardPanel params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function BoardPanel({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ assignee?: string; type?: string; priority?: string }>;
}) {
  await connection();
  const { id } = await params;
  const query = await searchParams;

  let actor: Awaited<ReturnType<typeof requireCurrentUser>>;

  try {
    actor = await requireCurrentUser();
  } catch (error) {
    if (error instanceof AuthError) {
      return <SignedOut label="Board" title="You are not signed in" lede="Sign in to see the board." />;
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
          <p className="text-sm font-medium text-slate">Board</p>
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

  const assignee = one(query.assignee);
  const type = one(query.type);
  const priority = one(query.priority);
  const sprints = await listSprints(getPrisma(), actor, id);
  const usesSprints = sprints.length > 0;
  const activeSprint = sprints.find((sprint) => sprint.state === "ACTIVE") ?? null;
  const boardIssues = usesSprints
    ? result.issues.filter((issue) => issue.sprint?.id === activeSprint?.id)
    : result.issues;

  return (
    <AccountFrame nav current="projects" user={{ name: actor.name, email: actor.email }}>
      <PageHeading
        title={result.project.name}
        action={<ProjectNav projectId={result.project.id} current="board" />}
      />
      <ProjectLinks figmaUrl={result.project.figmaUrl} teamName={result.project.teamName} />
      {activeSprint ? (
        <section className={`${cardClass} mt-6 p-5 sm:p-6`}>
          <p className="text-sm font-medium text-slate">Active sprint</p>
          <h2 className="mt-1 text-lg font-semibold">{activeSprint.name}</h2>
          <p className="mt-1 text-sm text-slate">{formatDateRange(activeSprint.startsOn, activeSprint.endsOn)}</p>
          {activeSprint.goal ? <p className="mt-2 text-sm text-slate">{activeSprint.goal}</p> : null}
          <p className="mt-2 text-sm text-slate">
            {boardIssues.reduce((sum, issue) => sum + (issue.points ?? 0), 0)} story points
          </p>
        </section>
      ) : null}
      {usesSprints && !activeSprint ? (
        <p className="mt-6 text-sm text-slate">Start a sprint from the backlog to put work on this board.</p>
      ) : null}
      <IssueBoard
        projectId={result.project.id}
        projectKey={result.project.key}
        canEdit={canEditIssues(result.role)}
        statuses={result.statuses}
        members={result.members}
        filters={{
          assignee: assignee === "unassigned" || result.members.some((member) => member.id === assignee) ? assignee : "",
          type: type === "TASK" || type === "BUG" || type === "STORY" || type === "EPIC" || type === "SUBTASK" ? type : "",
          priority: priority === "LOW" || priority === "MEDIUM" || priority === "HIGH" ? priority : "",
        }}
        issues={boardIssues.map((issue) => ({
          id: issue.id,
          number: issue.number,
          title: issue.title,
          type: issue.type,
          priority: issue.priority,
          points: issue.points,
          dueAt: issue.dueAt,
          when: `${issue.status.category === "TODO" ? "Created" : "Moved"} ${formatWhen(
            issue.status.category === "TODO" ? issue.createdAt : issue.statusChangedAt,
          )}`,
          overdue: isOverdue(issue.dueAt, issue.status.category),
          statusId: issue.status.id,
          assignee: issue.assignee,
        }))}
      />
    </AccountFrame>
  );
}

function one(value: string | undefined) {
  return value ?? "";
}
