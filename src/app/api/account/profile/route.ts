import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { withActor, withMutation } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { getPersonProfile, saveOwnAvatar, updateOwnProfile } from "@/lib/profile";
import { profileSchema } from "@/lib/validation";

export const GET = withActor(async ({ actor }) => {
  return Response.json(await getPersonProfile(getPrisma(), actor, actor.id));
});

export const PATCH = withMutation(async ({ actor, body }) => {
  const input = profileSchema.parse(body);
  return Response.json(await updateOwnProfile(getPrisma(), actor, input));
});

// Multipart upload: withMutation always parses JSON, so use withActor + manual origin check.
export const POST = withActor(async ({ request, actor }) => {
  assertSameOrigin(request);
  const form = await request.formData();
  const file = form.get("file");

  if (!(file instanceof File)) {
    throw new AuthError("Choose a picture.", 400);
  }

  return Response.json(
    await saveOwnAvatar(getPrisma(), actor, {
      filename: file.name || "profile",
      bytes: Buffer.from(await file.arrayBuffer()),
    }),
  );
});
