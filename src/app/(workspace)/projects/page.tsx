import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AccountFrame, PageHeading, PageLoading, SignedOut } from "@/components/account-frame";
import { ProjectForm } from "@/components/project-form";
import { cardClass, linkClass } from "@/components/screen";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { formatWhen } from "@/lib/format";
import { canCreateProject } from "@/lib/permissions";
import { listProjects } from "@/lib/projects";

export const metadata = {
  title: "Projects · Kaamboard",
};

export default function ProjectsPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading projects…" shape="projects" />}>
      <ProjectsPanel />
    </Suspense>
  );
}

async function ProjectsPanel() {
  await connection();

  let actor: Awaited<ReturnType<typeof requireCurrentUser>>;

  try {
    actor = await requireCurrentUser();
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <SignedOut
          label="Projects"
          title="You are not signed in"
          lede="Sign in to see the projects you belong to."
        />
      );
    }

    throw error;
  }

  const projects = await listProjects(getPrisma(), actor);
  const canCreate = canCreateProject(actor.role);

  return (
    <AccountFrame nav current="projects" user={{ name: actor.name, email: actor.email }}>
      <PageHeading title={actor.workspaceName} />
      {canCreate ? (
        <section className={`${cardClass} mt-6 p-6 sm:p-8`}>
          <h2 className="text-lg font-semibold">New project</h2>
          <ProjectForm />
        </section>
      ) : null}
      <section className="mt-8">
        <h2 className="text-lg font-semibold text-ink">Your projects</h2>
        {projects.length === 0 ? (
          <p className="mt-3 text-slate">
            {canCreate ? "Create a project to get started." : "You are not on a project yet."}
          </p>
        ) : (
          <ul className="mt-3 grid gap-3">
            {projects.map((project) => (
              <li key={project.id} className={`${cardClass} p-5`}>
                <Link href={`/projects/${project.id}/issues`} className="block">
                  <p className="text-sm font-medium text-slate">{project.key}</p>
                  <h3 className="mt-1 text-xl font-semibold">{project.name}</h3>
                  {project.description ? (
                    <p className="mt-2 text-sm leading-6 text-slate">{project.description}</p>
                  ) : null}
                  <p className="mt-2 text-sm text-slate">
                    {project.owners.length > 1 ? "Owners" : "Owner"}
                    {" · "}
                    {project.owners.length > 0 ? project.owners.join(", ") : "Not set"}
                    {project.teamName ? ` · Team ${project.teamName}` : ""}
                  </p>
                  <p className="mt-1 text-sm text-slate">Created · {formatWhen(project.createdAt)}</p>
                </Link>
                <div className="mt-3 flex items-center justify-between gap-3 text-sm text-slate">
                  <p>
                    {project.role === "OWNER" ? "Owner" : "Member"}
                    {project.archivedAt ? " · Archived" : ""}
                  </p>
                  <span className="flex items-center gap-3">
                    <Link href={`/projects/${project.id}/board`} className={linkClass}>
                      Board
                    </Link>
                    <Link href={`/projects/${project.id}/backlog`} className={linkClass}>
                      Backlog
                    </Link>
                    <Link href={`/projects/${project.id}/messages`} className={linkClass}>
                      Messages
                    </Link>
                    <Link href={`/projects/${project.id}/settings`} className={linkClass}>
                      Settings
                    </Link>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AccountFrame>
  );
}
