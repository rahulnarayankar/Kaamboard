import { getPrisma } from "@/lib/db";
import { withMutation } from "@/lib/http";
import { createStatus } from "@/lib/statuses";
import { createStatusSchema } from "@/lib/validation";

export const POST = withMutation<{ id: string }>(async ({ actor, params, body }) => {
  const input = createStatusSchema.parse(body);
  const status = await createStatus(getPrisma(), actor, params.id, input);

  return Response.json({ status }, { status: 201 });
});
