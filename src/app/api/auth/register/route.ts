import { getCurrentUser, registerAccount, setSessionCookie } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { jsonFromError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { canRegister } from "@/lib/permissions";
import { registerSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    await getCurrentUser();
    assertSameOrigin(request);
    const input = registerSchema.parse(await readJson(request));
    const db = getPrisma();

    if (!canRegister(await db.user.count())) {
      throw new AuthError("Registration is closed.", 403);
    }

    const result = await registerAccount(db, input);
    await setSessionCookie(result.token, result.expiresAt);
    return Response.json({ user: result.user });
  } catch (error) {
    return jsonFromError(error);
  }
}
