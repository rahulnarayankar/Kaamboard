import { addChatMembers } from "@/lib/chat";
import { getPrisma } from "@/lib/db";
import { withMutation } from "@/lib/http";
import { addChatMembersSchema } from "@/lib/validation";

export const POST = withMutation<{ id: string }>(async ({ actor, params, body }) => {
  const input = addChatMembersSchema.parse(body);
  const room = await addChatMembers(getPrisma(), actor, params.id, input);
  return Response.json({ room }, { status: 201 });
});
