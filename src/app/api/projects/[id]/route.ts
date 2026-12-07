import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { getProject, updateProject } from "@/lib/projects";
import { updateProjectSchema } from "@/lib/validation";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const actor = await requireCurrentUser();
    const result = await getProject(getPrisma(), actor, id);

    return Response.json({
      ...result,
      project: {
        ...result.project,
        archivedAt: result.project.archivedAt?.toISOString() ?? null,
      },
    });
  } catch (error) {
    return jsonFromError(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = updateProjectSchema.parse(await readJson(request));
    const project = await updateProject(getPrisma(), actor, id, input);

    return Response.json({
      project: { ...project, archivedAt: project.archivedAt?.toISOString() ?? null },
    });
  } catch (error) {
    return jsonFromError(error);
  }
}
