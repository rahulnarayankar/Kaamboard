import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { completeSprint } from "@/lib/sprints";
import { completeSprintSchema } from "@/lib/validation";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = completeSprintSchema.parse(await readJson(request));
    const sprint = await completeSprint(getPrisma(), actor, id, input);
    return Response.json({ sprint });
  } catch (error) {
    return jsonFromError(error);
  }
}
