import { getCurrentUser, loginAccount, setSessionCookie } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { jsonFromError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import {
  assertLoginAllowed,
  clearLoginFailures,
  clientAddress,
  loginRateKey,
  recordLoginFailure,
} from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    await getCurrentUser();
    assertSameOrigin(request);
    const input = loginSchema.parse(await readJson(request));
    const key = loginRateKey(clientAddress(request), input.email);
    assertLoginAllowed(key);

    try {
      const result = await loginAccount(getPrisma(), input);
      clearLoginFailures(key);
      await setSessionCookie(result.token, result.expiresAt);
      return Response.json({ user: result.user });
    } catch (error) {
      if (error instanceof AuthError && error.status === 401) {
        recordLoginFailure(key);
      }

      throw error;
    }
  } catch (error) {
    return jsonFromError(error);
  }
}
