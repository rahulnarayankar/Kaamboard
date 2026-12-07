import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AccountFrame, PageHeading, PageLoading, SignedOut } from "@/components/account-frame";
import { LogoutButton } from "@/components/logout-button";
import { ProjectMembers } from "@/components/project-members";
import { ProjectNav } from "@/components/project-nav";
import { ProjectSettingsForm } from "@/components/project-settings-form";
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
        <AccountFrame nav current="projects" action={<LogoutButton variant="header" />}>
          <p className="text-sm font-medium text-teal">Project</p>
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
    <AccountFrame nav current="projects" action={<LogoutButton variant="header" />}>
      <PageHeading
        title={result.project.name}
        action={<ProjectNav projectId={result.project.id} current="settings" />}
      />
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
              }}
            />
          </div>
        ) : (
          <dl className="mt-4 grid gap-4">
            <div>
              <dt className="text-sm text-slate">Description</dt>
              <dd className="mt-1">{result.project.description || "No description"}</dd>
            </div>
          </dl>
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
