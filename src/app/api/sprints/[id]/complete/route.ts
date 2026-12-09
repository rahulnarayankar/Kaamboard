import { getPrisma } from "@/lib/db";
import { withMutation } from "@/lib/http";
import { completeSprint } from "@/lib/sprints";
import { completeSprintSchema } from "@/lib/validation";

export const POST = withMutation<{ id: string }>(async ({ actor, params, body }) => {
  const input = completeSprintSchema.parse(body);
  const sprint = await completeSprint(getPrisma(), actor, params.id, input);
  return Response.json({ sprint });
});
