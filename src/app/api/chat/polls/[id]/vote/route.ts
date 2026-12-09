import { voteChatPoll } from "@/lib/chat";
import { getPrisma } from "@/lib/db";
import { withMutation } from "@/lib/http";
import { chatVoteSchema } from "@/lib/validation";

export const POST = withMutation<{ id: string }>(async ({ actor, params, body }) => {
  const input = chatVoteSchema.parse(body);
  return Response.json(await voteChatPoll(getPrisma(), actor, params.id, input));
});
