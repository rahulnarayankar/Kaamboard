import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { deleteIssue, getIssueById, updateIssue } from "@/lib/issues";
import { assertSameOrigin } from "@/lib/origin";
import { updateIssueSchema } from "@/lib/validation";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const actor = await requireCurrentUser();
    return Response.json(await getIssueById(getPrisma(), actor, id));
  } catch (error) {
    return jsonFromError(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = updateIssueSchema.parse(await readJson(request));
    const issue = await updateIssue(getPrisma(), actor, id, input);
    return Response.json({ issue });
  } catch (error) {
    return jsonFromError(error);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    await deleteIssue(getPrisma(), actor, id);
    return Response.json({ ok: true });
  } catch (error) {
    return jsonFromError(error);
  }
}
