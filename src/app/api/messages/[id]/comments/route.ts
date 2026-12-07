import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { addMessageComment } from "@/lib/messages";
import { assertSameOrigin } from "@/lib/origin";
import { messageCommentSchema } from "@/lib/validation";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = messageCommentSchema.parse(await readJson(request));
    const comment = await addMessageComment(getPrisma(), actor, id, input);
    return Response.json({ comment }, { status: 201 });
  } catch (error) {
    return jsonFromError(error);
  }
}
