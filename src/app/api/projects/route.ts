import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { createProject, listProjects } from "@/lib/projects";
import { createProjectSchema } from "@/lib/validation";

export async function GET() {
  try {
    const actor = await requireCurrentUser();
    const projects = await listProjects(getPrisma(), actor);

    return Response.json({
      projects: projects.map((project) => ({
        ...project,
        archivedAt: project.archivedAt?.toISOString() ?? null,
      })),
    });
  } catch (error) {
    return jsonFromError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const input = createProjectSchema.parse(await readJson(request));
    const project = await createProject(getPrisma(), actor, input);

    return Response.json({
      project: { ...project, archivedAt: project.archivedAt?.toISOString() ?? null },
    });
  } catch (error) {
    return jsonFromError(error);
  }
}
