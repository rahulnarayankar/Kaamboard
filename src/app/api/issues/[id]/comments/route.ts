import { getPrisma } from "@/lib/db";
import { withMutation } from "@/lib/http";
import { addComment } from "@/lib/issues";
import { commentSchema } from "@/lib/validation";

export const POST = withMutation<{ id: string }>(async ({ actor, params, body }) => {
  const input = commentSchema.parse(body);
  const comment = await addComment(getPrisma(), actor, params.id, input);
  return Response.json({ comment }, { status: 201 });
});
