import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { createMessage, listMessages } from "@/lib/messages";
import { assertSameOrigin } from "@/lib/origin";
import { createMessageSchema } from "@/lib/validation";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    const { id } = await context.params;
    return Response.json(await listMessages(getPrisma(), actor, id));
  } catch (error) {
    return jsonFromError(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = createMessageSchema.parse(await readJson(request));
    const message = await createMessage(getPrisma(), actor, id, input);
    return Response.json({ message }, { status: 201 });
  } catch (error) {
    return jsonFromError(error);
  }
}
