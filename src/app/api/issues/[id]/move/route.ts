import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { moveIssue } from "@/lib/issues";
import { assertSameOrigin } from "@/lib/origin";
import { moveIssueSchema } from "@/lib/validation";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = moveIssueSchema.parse(await readJson(request));
    const issue = await moveIssue(getPrisma(), actor, id, input);
    return Response.json({ issue });
  } catch (error) {
    return jsonFromError(error);
  }
}
