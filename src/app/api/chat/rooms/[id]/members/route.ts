import { addChatMembers } from "@/lib/chat";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { addChatMembersSchema } from "@/lib/validation";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = addChatMembersSchema.parse(await readJson(request));
    const room = await addChatMembers(getPrisma(), actor, id, input);
    return Response.json({ room }, { status: 201 });
  } catch (error) {
    return jsonFromError(error);
  }
}
