import { postChatImage } from "@/lib/chat";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { jsonFromError } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const form = await request.formData();
    const file = form.get("file");

    if (!(file instanceof File)) {
      throw new AuthError("Choose an image.", 400);
    }

    return Response.json(
      await postChatImage(getPrisma(), actor, id, {
        filename: file.name || "image",
        bytes: Buffer.from(await file.arrayBuffer()),
      }),
      { status: 201 },
    );
  } catch (error) {
    return jsonFromError(error);
  }
}
