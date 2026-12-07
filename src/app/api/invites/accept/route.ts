import { getCurrentUser, setSessionCookie } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { acceptInvite } from "@/lib/invites";
import { assertSameOrigin } from "@/lib/origin";
import { acceptInviteSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    assertSameOrigin(request);
    const input = acceptInviteSchema.parse(await readJson(request));
    const result = await acceptInvite(getPrisma(), input, currentUser);
    await setSessionCookie(result.token, result.expiresAt);

    return Response.json({ user: result.user });
  } catch (error) {
    return jsonFromError(error);
  }
}
