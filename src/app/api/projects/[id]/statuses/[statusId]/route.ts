import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { deleteStatus, updateStatus } from "@/lib/statuses";
import { deleteStatusSchema, updateStatusSchema } from "@/lib/validation";

export async function PATCH(request: Request, context: { params: Promise<{ id: string; statusId: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id, statusId } = await context.params;
    const input = updateStatusSchema.parse(await readJson(request));
    const status = await updateStatus(getPrisma(), actor, id, statusId, input);

    return Response.json({ status });
  } catch (error) {
    return jsonFromError(error);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string; statusId: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id, statusId } = await context.params;
    const input = deleteStatusSchema.parse(await readJson(request));
    await deleteStatus(getPrisma(), actor, id, statusId, input);

    return Response.json({ ok: true });
  } catch (error) {
    return jsonFromError(error);
  }
}
