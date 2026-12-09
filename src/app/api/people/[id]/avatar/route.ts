import { getPrisma } from "@/lib/db";
import { withActor } from "@/lib/http";
import { openAvatar } from "@/lib/profile";

export const GET = withActor<{ id: string }>(async ({ actor, params }) => {
  const file = await openAvatar(getPrisma(), actor, params.id);
  return new Response(new Uint8Array(file.bytes), { headers: file.headers });
});
