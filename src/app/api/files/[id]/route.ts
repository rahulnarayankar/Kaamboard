import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError } from "@/lib/http";
import { openAttachment } from "@/lib/issues";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const actor = await requireCurrentUser();
    const file = await openAttachment(getPrisma(), actor, id);

    return new Response(new Uint8Array(file.bytes), { headers: file.headers });
  } catch (error) {
    return jsonFromError(error);
  }
}
