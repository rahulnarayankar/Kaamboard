import { getPrisma } from "@/lib/db";
import { withMutation } from "@/lib/http";
import { deleteTeam } from "@/lib/teams";

export const DELETE = withMutation<{ id: string }>(async ({ actor, params }) => {
  await deleteTeam(getPrisma(), actor, params.id);
  return Response.json({ ok: true });
});
