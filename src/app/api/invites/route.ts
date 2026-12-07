import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { createInvite, listInvites } from "@/lib/invites";
import { assertSameOrigin } from "@/lib/origin";
import { inviteSchema } from "@/lib/validation";

export async function GET() {
  try {
    const actor = await requireCurrentUser();
    const invites = await listInvites(getPrisma(), actor);

    return Response.json({
      invites: invites.map((invite) => ({
        ...invite,
        expiresAt: invite.expiresAt.toISOString(),
      })),
    });
  } catch (error) {
    return jsonFromError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const input = inviteSchema.parse(await readJson(request));
    const result = await createInvite(getPrisma(), actor, input);

    return Response.json({
      invite: {
        ...result.invite,
        expiresAt: result.invite.expiresAt.toISOString(),
      },
      url: result.url,
    });
  } catch (error) {
    return jsonFromError(error);
  }
}
