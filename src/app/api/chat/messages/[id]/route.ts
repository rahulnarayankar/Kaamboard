import { deleteChatMessage } from "@/lib/chat";
import { getPrisma } from "@/lib/db";
import { withMutation } from "@/lib/http";

export const DELETE = withMutation<{ id: string }>(async ({ actor, params }) => {
  return Response.json(await deleteChatMessage(getPrisma(), actor, params.id));
});
