import { voteChatPoll } from "@/lib/chat";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { chatVoteSchema } from "@/lib/validation";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = chatVoteSchema.parse(await readJson(request));
    return Response.json(await voteChatPoll(getPrisma(), actor, id, input));
  } catch (error) {
    return jsonFromError(error);
  }
}
