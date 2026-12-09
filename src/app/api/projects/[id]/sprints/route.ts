import { getPrisma } from "@/lib/db";
import { withActor, withMutation } from "@/lib/http";
import { createSprint, listSprints } from "@/lib/sprints";
import { createSprintSchema } from "@/lib/validation";

export const GET = withActor<{ id: string }>(async ({ actor, params }) => {
  return Response.json({ sprints: await listSprints(getPrisma(), actor, params.id) });
});

export const POST = withMutation<{ id: string }>(async ({ actor, params, body }) => {
  const input = createSprintSchema.parse(body);
  const sprint = await createSprint(getPrisma(), actor, params.id, input);
  return Response.json({ sprint }, { status: 201 });
});
