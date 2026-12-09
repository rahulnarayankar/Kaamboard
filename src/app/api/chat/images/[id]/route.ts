import { openChatImage } from "@/lib/chat";
import { getPrisma } from "@/lib/db";
import { withActor } from "@/lib/http";

export const GET = withActor<{ id: string }>(async ({ actor, params }) => {
  const file = await openChatImage(getPrisma(), actor, params.id);
  return new Response(new Uint8Array(file.bytes), { headers: file.headers });
});
