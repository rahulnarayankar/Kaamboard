import { getPrisma } from "@/lib/db";
import { withActor, withMutation } from "@/lib/http";
import { createTeam, listTeams } from "@/lib/teams";
import { createTeamSchema } from "@/lib/validation";

export const GET = withActor(async ({ actor }) => {
  return Response.json({ teams: await listTeams(getPrisma(), actor) });
});

export const POST = withMutation(async ({ actor, body }) => {
  const input = createTeamSchema.parse(body);
  const team = await createTeam(getPrisma(), actor, input);
  return Response.json({ team }, { status: 201 });
});
