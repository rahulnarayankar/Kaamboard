import { openChatImage } from "@/lib/chat";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError } from "@/lib/http";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    const { id } = await context.params;
    const file = await openChatImage(getPrisma(), actor, id);
    return new Response(new Uint8Array(file.bytes), { headers: file.headers });
  } catch (error) {
    return jsonFromError(error);
  }
}
