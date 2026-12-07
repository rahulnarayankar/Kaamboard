import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { createSprint, listSprints } from "@/lib/sprints";
import { createSprintSchema } from "@/lib/validation";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const actor = await requireCurrentUser();
    return Response.json({ sprints: await listSprints(getPrisma(), actor, id) });
  } catch (error) {
    return jsonFromError(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = createSprintSchema.parse(await readJson(request));
    const sprint = await createSprint(getPrisma(), actor, id, input);
    return Response.json({ sprint }, { status: 201 });
  } catch (error) {
    return jsonFromError(error);
  }
}
