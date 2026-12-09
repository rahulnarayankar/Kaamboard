import { getPrisma } from "@/lib/db";
import { withMutation } from "@/lib/http";
import { addMessageComment } from "@/lib/messages";
import { messageCommentSchema } from "@/lib/validation";

export const POST = withMutation<{ id: string }>(async ({ actor, params, body }) => {
  const input = messageCommentSchema.parse(body);
  const comment = await addMessageComment(getPrisma(), actor, params.id, input);
  return Response.json({ comment }, { status: 201 });
});
