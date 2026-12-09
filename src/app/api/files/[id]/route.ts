import { getPrisma } from "@/lib/db";
import { withActor } from "@/lib/http";
import { openAttachment } from "@/lib/issues";

export const GET = withActor<{ id: string }>(async ({ actor, params }) => {
  const file = await openAttachment(getPrisma(), actor, params.id);
  return new Response(new Uint8Array(file.bytes), { headers: file.headers });
});
