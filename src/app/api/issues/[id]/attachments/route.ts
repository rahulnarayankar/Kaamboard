import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { jsonFromError } from "@/lib/http";
import { addAttachment } from "@/lib/issues";
import { assertSameOrigin } from "@/lib/origin";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const form = await request.formData();
    const file = form.get("file");

    if (!(file instanceof File)) {
      throw new AuthError("Choose a file.", 400);
    }

    const attachment = await addAttachment(getPrisma(), actor, id, {
      filename: file.name || "upload",
      bytes: Buffer.from(await file.arrayBuffer()),
      contentType: file.type,
    });

    return Response.json({ attachment }, { status: 201 });
  } catch (error) {
    return jsonFromError(error);
  }
}
