import { clearSessionCookie, deleteCurrentSession, getCurrentUser } from "@/lib/auth";
import { AuthError } from "@/lib/errors";
import { jsonFromError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/origin";
import { z } from "zod";

const logoutSchema = z.object({}).strict();

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    assertSameOrigin(request);
    logoutSchema.parse(await readJson(request));

    if (!user) {
      throw new AuthError("Sign in required.", 401);
    }

    await deleteCurrentSession();
    await clearSessionCookie();
    return Response.json({ ok: true });
  } catch (error) {
    return jsonFromError(error);
  }
}
