import { getPrisma } from "@/lib/db";
import { withActor, withMutation } from "@/lib/http";
import { createMessage, listMessages } from "@/lib/messages";
import { createMessageSchema } from "@/lib/validation";

export const GET = withActor<{ id: string }>(async ({ actor, params }) => {
  return Response.json(await listMessages(getPrisma(), actor, params.id));
});

export const POST = withMutation<{ id: string }>(async ({ actor, params, body }) => {
  const input = createMessageSchema.parse(body);
  const message = await createMessage(getPrisma(), actor, params.id, input);
  return Response.json({ message }, { status: 201 });
});
