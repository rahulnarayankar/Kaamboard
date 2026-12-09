import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AccountFrame, PageHeading, PageLoading, SignedOut } from "@/components/account-frame";
import { ProjectLinks } from "@/components/project-links";
import { ProjectMembers } from "@/components/project-members";
import { ProjectNav } from "@/components/project-nav";
import { ProjectSettingsForm } from "@/components/project-settings-form";
import { ProjectWorkflow } from "@/components/project-workflow";
import { cardClass, linkClass } from "@/components/screen";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { canManageProjectMembers } from "@/lib/permissions";
import { getProject } from "@/lib/projects";

export const metadata = {
  title: "Project settings · Kaamboard",
};

export default function ProjectSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageLoading label="Loading project…" shape="settings" />}>
      <SettingsPanel params={params} />
    </Suspense>
  );
}

async function SettingsPanel({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  let actor: Awaited<ReturnType<typeof requireCurrentUser>>;

  try {
    actor = await requireCurrentUser();
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <SignedOut
          label="Project"
          title="You are not signed in"
          lede="Sign in to open this project."
        />
      );
    }

    throw error;
  }

  let result: Awaited<ReturnType<typeof getProject>>;

  try {
    result = await getProject(getPrisma(), actor, id);
  } catch (error) {
    if (error instanceof AuthError && error.status === 404) {
      return (
        <AccountFrame nav current="projects" user={{ name: actor.name, email: actor.email }}>
          <p className="text-sm font-medium text-slate">Project</p>
          <section className={`${cardClass} mt-4 p-6 sm:p-8`}>
            <h1 className="text-2xl font-semibold tracking-tight">Project not found</h1>
            <p className="mt-2 text-base leading-7 text-slate">
              This project is not available to you.
            </p>
            <Link className={`${linkClass} mt-6 inline-block`} href="/projects">
              Back to projects
            </Link>
          </section>
        </AccountFrame>
      );
    }

    throw error;
  }

  const canManage = canManageProjectMembers(result.role);

  return (
    <AccountFrame nav current="projects" user={{ name: actor.name, email: actor.email }}>
      <PageHeading
        title={result.project.name}
        action={<ProjectNav projectId={result.project.id} current="settings" />}
      />
      <ProjectLinks figmaUrl={result.project.figmaUrl} teamName={result.teams.find((team) => team.id === result.project.teamId)?.name ?? null} />
      <section className={`${cardClass} mt-6 p-6 sm:p-8`}>
        <h2 className="text-lg font-semibold">Details</h2>
        {canManage ? (
          <div className="mt-4">
            <ProjectSettingsForm
              project={{
                id: result.project.id,
                name: result.project.name,
                description: result.project.description,
                archived: Boolean(result.project.archivedAt),
                figmaUrl: result.project.figmaUrl,
                teamId: result.project.teamId,
              }}
              teams={result.teams}
            />
          </div>
        ) : (
          <dl className="mt-4 grid gap-4">
            <div>
              <dt className="text-sm text-slate">Description</dt>
              <dd className="mt-1">{result.project.description || "No description"}</dd>
            </div>
            <div>
              <dt className="text-sm text-slate">Figma</dt>
              <dd className="mt-1">{result.project.figmaUrl || "No Figma link"}</dd>
            </div>
          </dl>
        )}
      </section>
      <section className={`${cardClass} mt-4 p-6 sm:p-8`}>
        <h2 className="text-lg font-semibold">Workflow</h2>
        {canManage ? (
          <ProjectWorkflow
            key={result.statuses.map((status) => `${status.id}:${status.name}:${status.category}`).join("|")}
            projectId={result.project.id}
            statuses={result.statuses}
          />
        ) : (
          <ul className="mt-4 grid gap-2">
            {result.statuses.map((status) => (
              <li key={status.id} className="text-sm text-slate">
                {status.name}
                {" · "}
                {status.issueCount} {status.issueCount === 1 ? "issue" : "issues"}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className={`${cardClass} mt-4 p-6 sm:p-8`}>
        <h2 className="text-lg font-semibold">Members</h2>
        <ProjectMembers
          projectId={result.project.id}
          members={result.members}
          candidates={result.candidates}
          canManage={canManage}
        />
      </section>
    </AccountFrame>
  );
}
