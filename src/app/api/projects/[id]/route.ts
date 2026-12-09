import { getPrisma } from "@/lib/db";
import { withActor, withMutation } from "@/lib/http";
import { getProject, updateProject } from "@/lib/projects";
import { updateProjectSchema } from "@/lib/validation";

export const GET = withActor<{ id: string }>(async ({ actor, params }) => {
  const result = await getProject(getPrisma(), actor, params.id);

  return Response.json({
    ...result,
    project: {
      ...result.project,
      archivedAt: result.project.archivedAt?.toISOString() ?? null,
    },
  });
});

export const PATCH = withMutation<{ id: string }>(async ({ actor, params, body }) => {
  const input = updateProjectSchema.parse(body);
  const project = await updateProject(getPrisma(), actor, params.id, input);

  return Response.json({
    project: { ...project, archivedAt: project.archivedAt?.toISOString() ?? null },
  });
});
