import { listChat, openDirectChat, openGroupChat } from "@/lib/chat";
import { getPrisma } from "@/lib/db";
import { withActor, withMutation } from "@/lib/http";
import { openDirectChatSchema, openGroupChatSchema } from "@/lib/validation";

export const GET = withActor(async ({ actor }) => {
  return Response.json(await listChat(getPrisma(), actor));
});

export const POST = withMutation(async ({ actor, body }) => {
  const grouped = body !== null && typeof body === "object" && "name" in body;
  const room = grouped
    ? await openGroupChat(getPrisma(), actor, openGroupChatSchema.parse(body))
    : await openDirectChat(getPrisma(), actor, openDirectChatSchema.parse(body));
  return Response.json({ room }, { status: 201 });
});
