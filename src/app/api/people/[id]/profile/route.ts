import { getPrisma } from "@/lib/db";
import { withActor } from "@/lib/http";
import { getPersonProfile } from "@/lib/profile";

export const GET = withActor<{ id: string }>(async ({ actor, params }) => {
  return Response.json(await getPersonProfile(getPrisma(), actor, params.id));
});
