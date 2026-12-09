import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { deleteTeam } from "@/lib/teams";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    await deleteTeam(getPrisma(), actor, id);
    return Response.json({ ok: true });
  } catch (error) {
    return jsonFromError(error);
  }
}
