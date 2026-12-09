import { getPrisma } from "@/lib/db";
import { withMutation } from "@/lib/http";
import { startSprint } from "@/lib/sprints";

export const POST = withMutation<{ id: string }>(async ({ actor, params }) => {
  const sprint = await startSprint(getPrisma(), actor, params.id);
  return Response.json({ sprint });
});
