import { postChatImage } from "@/lib/chat";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { withActor } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";

// Multipart upload: withMutation always parses JSON, so use withActor + manual origin check.
export const POST = withActor<{ id: string }>(async ({ request, actor, params }) => {
  assertSameOrigin(request);
  const form = await request.formData();
  const file = form.get("file");

  if (!(file instanceof File)) {
    throw new AuthError("Choose an image.", 400);
  }

  return Response.json(
    await postChatImage(getPrisma(), actor, params.id, {
      filename: file.name || "image",
      bytes: Buffer.from(await file.arrayBuffer()),
    }),
    { status: 201 },
  );
});
