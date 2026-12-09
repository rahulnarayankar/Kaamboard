import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { createStatus } from "@/lib/statuses";
import { createStatusSchema } from "@/lib/validation";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = createStatusSchema.parse(await readJson(request));
    const status = await createStatus(getPrisma(), actor, id, input);

    return Response.json({ status }, { status: 201 });
  } catch (error) {
    return jsonFromError(error);
  }
}
