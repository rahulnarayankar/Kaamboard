import { getPrisma } from "@/lib/db";
import { withActor, withMutation } from "@/lib/http";
import { createProject, listProjects } from "@/lib/projects";
import { createProjectSchema } from "@/lib/validation";

export const GET = withActor(async ({ actor }) => {
  const projects = await listProjects(getPrisma(), actor);

  return Response.json({
    projects: projects.map((project) => ({
      ...project,
      archivedAt: project.archivedAt?.toISOString() ?? null,
    })),
  });
});

export const POST = withMutation(async ({ actor, body }) => {
  const input = createProjectSchema.parse(body);
  const project = await createProject(getPrisma(), actor, input);

  return Response.json({
    project: { ...project, archivedAt: project.archivedAt?.toISOString() ?? null },
  });
});
