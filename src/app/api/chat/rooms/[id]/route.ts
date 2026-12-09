import { requireCurrentUser } from "@/lib/auth";
import { getChatRoom } from "@/lib/chat";
import { getPrisma } from "@/lib/db";
import { jsonFromError } from "@/lib/http";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    const { id } = await context.params;
    return Response.json(await getChatRoom(getPrisma(), actor, id));
  } catch (error) {
    return jsonFromError(error);
  }
}
