import { getCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { completePasswordReset } from "@/lib/password-resets";
import { completeResetSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    await getCurrentUser();
    assertSameOrigin(request);
    const input = completeResetSchema.parse(await readJson(request));
    await completePasswordReset(getPrisma(), input);

    return Response.json({ ok: true });
  } catch (error) {
    return jsonFromError(error);
  }
}
