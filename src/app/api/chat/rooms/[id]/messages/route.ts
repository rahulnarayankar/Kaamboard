import { postChatMessage } from "@/lib/chat";
import { getPrisma } from "@/lib/db";
import { withMutation } from "@/lib/http";
import { chatMessageSchema } from "@/lib/validation";

export const POST = withMutation<{ id: string }>(async ({ actor, params, body }) => {
  const input = chatMessageSchema.parse(body);
  return Response.json(await postChatMessage(getPrisma(), actor, params.id, input), {
    status: 201,
  });
});
