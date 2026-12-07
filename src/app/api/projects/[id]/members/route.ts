import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { addProjectMember, getProject, removeProjectMember } from "@/lib/projects";
import { projectMemberSchema, removeProjectMemberSchema } from "@/lib/validation";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const actor = await requireCurrentUser();
    const result = await getProject(getPrisma(), actor, id);

    return Response.json({ members: result.members });
  } catch (error) {
    return jsonFromError(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = projectMemberSchema.parse(await readJson(request));
    await addProjectMember(getPrisma(), actor, id, input);

    return Response.json({ ok: true });
  } catch (error) {
    return jsonFromError(error);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = removeProjectMemberSchema.parse(await readJson(request));
    await removeProjectMember(getPrisma(), actor, id, input.userId);

    return Response.json({ ok: true });
  } catch (error) {
    return jsonFromError(error);
  }
}
