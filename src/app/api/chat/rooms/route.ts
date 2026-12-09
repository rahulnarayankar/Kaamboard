import { listChat, openDirectChat } from "@/lib/chat";
import { getPrisma } from "@/lib/db";
import { withActor, withMutation } from "@/lib/http";
import { openDirectChatSchema } from "@/lib/validation";

export const GET = withActor(async ({ actor }) => {
  return Response.json(await listChat(getPrisma(), actor));
});

export const POST = withMutation(async ({ actor, body }) => {
  const room = await openDirectChat(getPrisma(), actor, openDirectChatSchema.parse(body));
  return Response.json({ room }, { status: 201 });
});
