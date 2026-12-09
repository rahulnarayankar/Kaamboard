import { getPrisma } from "@/lib/db";
import { withActor, withMutation } from "@/lib/http";
import { createInvite, listInvites } from "@/lib/invites";
import { inviteSchema } from "@/lib/validation";

export const GET = withActor(async ({ actor }) => {
  const invites = await listInvites(getPrisma(), actor);

  return Response.json({
    invites: invites.map((invite) => ({
      ...invite,
      expiresAt: invite.expiresAt.toISOString(),
    })),
  });
});

export const POST = withMutation(async ({ actor, body }) => {
  const input = inviteSchema.parse(body);
  const result = await createInvite(getPrisma(), actor, input);

  return Response.json({
    invite: {
      ...result.invite,
      expiresAt: result.invite.expiresAt.toISOString(),
    },
    url: result.url,
  });
});
