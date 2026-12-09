import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError } from "@/lib/http";
import { getPersonProfile } from "@/lib/profile";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    const { id } = await context.params;
    return Response.json(await getPersonProfile(getPrisma(), actor, id));
  } catch (error) {
    return jsonFromError(error);
  }
}
