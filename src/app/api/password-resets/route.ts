import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { createPasswordReset } from "@/lib/password-resets";
import { passwordResetSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const input = passwordResetSchema.parse(await readJson(request));
    const result = await createPasswordReset(getPrisma(), actor, input);

    return Response.json(result);
  } catch (error) {
    return jsonFromError(error);
  }
}
