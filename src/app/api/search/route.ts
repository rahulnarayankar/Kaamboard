import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError } from "@/lib/http";
import { canViewWorkspace } from "@/lib/permissions";
import { searchWork } from "@/lib/search";
import { searchSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const actor = await requireCurrentUser();
    const input = searchSchema.parse({ q: new URL(request.url).searchParams.get("q") ?? "" });

    if (!canViewWorkspace(actor.role)) {
      return Response.json({ results: [] });
    }

    return Response.json({ results: await searchWork(getPrisma(), actor, input.q) });
  } catch (error) {
    return jsonFromError(error);
  }
}
