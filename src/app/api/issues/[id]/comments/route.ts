import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { addComment } from "@/lib/issues";
import { assertSameOrigin } from "@/lib/origin";
import { commentSchema } from "@/lib/validation";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = commentSchema.parse(await readJson(request));
    const comment = await addComment(getPrisma(), actor, id, input);
    return Response.json({ comment }, { status: 201 });
  } catch (error) {
    return jsonFromError(error);
  }
}
