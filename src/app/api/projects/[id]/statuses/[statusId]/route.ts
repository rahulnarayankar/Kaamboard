import { getPrisma } from "@/lib/db";
import { withMutation } from "@/lib/http";
import { deleteStatus, updateStatus } from "@/lib/statuses";
import { deleteStatusSchema, updateStatusSchema } from "@/lib/validation";

type StatusParams = { id: string; statusId: string };

export const PATCH = withMutation<StatusParams>(async ({ actor, params, body }) => {
  const input = updateStatusSchema.parse(body);
  const status = await updateStatus(getPrisma(), actor, params.id, params.statusId, input);

  return Response.json({ status });
});

export const DELETE = withMutation<StatusParams>(async ({ actor, params, body }) => {
  const input = deleteStatusSchema.parse(body);
  await deleteStatus(getPrisma(), actor, params.id, params.statusId, input);

  return Response.json({ ok: true });
});
