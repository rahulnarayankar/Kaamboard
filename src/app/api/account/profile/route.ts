import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { jsonFromError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { getPersonProfile, saveOwnAvatar, updateOwnProfile } from "@/lib/profile";
import { profileSchema } from "@/lib/validation";

export async function GET() {
  try {
    const actor = await requireCurrentUser();
    return Response.json(await getPersonProfile(getPrisma(), actor, actor.id));
  } catch (error) {
    return jsonFromError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const input = profileSchema.parse(await readJson(request));
    return Response.json(await updateOwnProfile(getPrisma(), actor, input));
  } catch (error) {
    return jsonFromError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireCurrentUser();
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
  } catch (error) {
    return jsonFromError(error);
  }
}
