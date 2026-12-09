import { Suspense } from "react";
import { connection } from "next/server";
import { PageHeading, PageLoading } from "@/components/account-frame";
import { ProjectCard } from "@/components/project-card";
import { ProjectForm } from "@/components/project-form";
import { cardClass } from "@/components/screen";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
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
  const actor = await requireCurrentUser();
  const projects = await listProjects(getPrisma(), actor);
  const canCreate = canCreateProject(actor.role);
  const active = projects.filter((project) => !project.archivedAt);
  const archived = projects.filter((project) => project.archivedAt);

  return (
    <>
      <PageHeading
        title={actor.workspaceName}
        action={
          <p className="text-sm text-slate">
            {active.length} active
            {archived.length > 0 ? ` · ${archived.length} archived` : ""}
          </p>
        }
      />

      {canCreate ? (
        <section className={`${cardClass} mt-6 p-6 sm:p-8`}>
          <h2 className="text-lg font-semibold">New project</h2>
          <p className="mt-1 text-sm text-slate">Create a board, invite people, and start tracking work.</p>
          <div className="mt-4">
            <ProjectForm />
          </div>
        </section>
      ) : null}

      <section className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-ink">Your projects</h2>
            <p className="mt-1 text-sm text-slate">Open a project to work the board, backlog, or issue list.</p>
          </div>
        </div>

        {active.length === 0 ? (
          <div className={`${cardClass} mt-4 p-8 text-center`}>
            <p className="text-base font-medium text-ink">
              {canCreate ? "No projects yet" : "You are not on a project yet"}
            </p>
            <p className="mt-2 text-sm text-slate">
              {canCreate
                ? "Use New project above to create the first one."
                : "Ask a workspace owner to add you to a project."}
            </p>
          </div>
        ) : (
          <ul className="mt-4 grid gap-4 lg:grid-cols-2">
            {active.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </ul>
        )}
      </section>

      {archived.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-base font-semibold text-ink">Archived</h2>
          <ul className="mt-3 grid gap-4 lg:grid-cols-2">
            {archived.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
