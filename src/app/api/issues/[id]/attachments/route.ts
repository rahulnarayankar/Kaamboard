import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { withActor } from "@/lib/http";
import { addAttachment } from "@/lib/issues";
import { assertSameOrigin } from "@/lib/origin";

// Multipart upload: withMutation always parses JSON, so use withActor + manual origin check.
export const POST = withActor<{ id: string }>(async ({ request, actor, params }) => {
  assertSameOrigin(request);
  const form = await request.formData();
  const file = form.get("file");

  if (!(file instanceof File)) {
    throw new AuthError("Choose a file.", 400);
  }

  const attachment = await addAttachment(getPrisma(), actor, params.id, {
    filename: file.name || "upload",
    bytes: Buffer.from(await file.arrayBuffer()),
    contentType: file.type,
  });

  return Response.json({ attachment }, { status: 201 });
});
