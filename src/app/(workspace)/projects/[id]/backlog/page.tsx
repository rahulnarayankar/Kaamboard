import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { PageHeading, PageLoading } from "@/components/account-frame";
import { BacklogPanel } from "@/components/backlog-panel";
import { ProjectLinks } from "@/components/project-links";
import { ProjectNav } from "@/components/project-nav";
import { cardClass } from "@/components/screen";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { listIssues } from "@/lib/issues";
import { canEditIssues } from "@/lib/permissions";
import { listSprints } from "@/lib/sprints";

export const metadata = {
  title: "Backlog · Kaamboard",
};

export default function BacklogPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageLoading label="Loading backlog…" shape="backlog" />}>
      <BacklogScreen params={params} />
    </Suspense>
  );
}

async function BacklogScreen({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  const actor = await requireCurrentUser();

  let result: Awaited<ReturnType<typeof listIssues>>;

  try {
    result = await listIssues(getPrisma(), actor, id);
  } catch (error) {
    if (error instanceof AuthError && error.status === 404) {
      return (
        <>
          <p className="text-sm font-medium text-slate">Backlog</p>
          <section className={`${cardClass} mt-4 p-6 sm:p-8`}>
            <h1 className="text-2xl font-semibold tracking-tight">Project not found</h1>
            <p className="mt-2 text-base leading-7 text-slate">This project is not available to you.</p>
            <Link className="mt-6 inline-block text-sm font-medium text-slate underline decoration-teal underline-offset-4" href="/projects">
              Back to projects
            </Link>
          </section>
        </>
      );
    }

    throw error;
  }

  const sprints = await listSprints(getPrisma(), actor, id);

  return (
    <>
      <PageHeading
        title={result.project.name}
        action={<ProjectNav projectId={result.project.id} current="backlog" />}
      />
      <ProjectLinks figmaUrl={result.project.figmaUrl} teamName={result.project.teamName} />
      <BacklogPanel
        projectId={result.project.id}
        projectKey={result.project.key}
        canEdit={canEditIssues(result.role)}
        sprints={sprints}
        issues={result.issues.map((issue) => ({
          id: issue.id,
          number: issue.number,
          title: issue.title,
          type: issue.type,
          points: issue.points,
          subtasks: result.issues.filter((child) => child.type === "SUBTASK" && child.parent?.id === issue.id).length,
          sprintId: issue.sprint?.id ?? null,
          parent: issue.parent ? { number: issue.parent.number, title: issue.parent.title } : null,
        }))}
      />
    </>
  );
}
