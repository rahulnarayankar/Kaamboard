import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { startSprint } from "@/lib/sprints";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const sprint = await startSprint(getPrisma(), actor, id);
    return Response.json({ sprint });
  } catch (error) {
    return jsonFromError(error);
  }
}
