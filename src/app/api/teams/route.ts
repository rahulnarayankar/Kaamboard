import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { createTeam, listTeams } from "@/lib/teams";
import { createTeamSchema } from "@/lib/validation";

export async function GET() {
  try {
    const actor = await requireCurrentUser();
    return Response.json({ teams: await listTeams(getPrisma(), actor) });
  } catch (error) {
    return jsonFromError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const input = createTeamSchema.parse(await readJson(request));
    const team = await createTeam(getPrisma(), actor, input);
    return Response.json({ team }, { status: 201 });
  } catch (error) {
    return jsonFromError(error);
  }
}
