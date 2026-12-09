import { requireCurrentUser } from "@/lib/auth";
import { postChatMessage } from "@/lib/chat";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { chatMessageSchema } from "@/lib/validation";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = chatMessageSchema.parse(await readJson(request));
    return Response.json(await postChatMessage(getPrisma(), actor, id, input), { status: 201 });
  } catch (error) {
    return jsonFromError(error);
  }
}
