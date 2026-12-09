import { requireCurrentUser } from "@/lib/auth";
import { listChat, openDirectChat, openGroupChat } from "@/lib/chat";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { openDirectChatSchema, openGroupChatSchema } from "@/lib/validation";

export async function GET() {
  try {
    const actor = await requireCurrentUser();
    return Response.json(await listChat(getPrisma(), actor));
  } catch (error) {
    return jsonFromError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const body = await readJson(request);
    const grouped = body !== null && typeof body === "object" && "name" in body;
    const room = grouped
      ? await openGroupChat(getPrisma(), actor, openGroupChatSchema.parse(body))
      : await openDirectChat(getPrisma(), actor, openDirectChatSchema.parse(body));
    return Response.json({ room }, { status: 201 });
  } catch (error) {
    return jsonFromError(error);
  }
}
