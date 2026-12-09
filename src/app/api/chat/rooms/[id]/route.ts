import { getChatRoom, syncChatRoom } from "@/lib/chat";
import { getPrisma } from "@/lib/db";
import { withActor } from "@/lib/http";

export const GET = withActor<{ id: string }>(async ({ request, actor, params }) => {
  const url = new URL(request.url);
  const sync = url.searchParams.get("sync") === "1";
  const after = url.searchParams.get("after") ?? undefined;
  const pollIds = (url.searchParams.get("pollIds") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const knownIds = (url.searchParams.get("known") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  if (sync) {
    return Response.json(await syncChatRoom(getPrisma(), actor, params.id, { after, pollIds, knownIds }));
  }

  return Response.json(await getChatRoom(getPrisma(), actor, params.id));
});
