import { getPrisma } from "@/lib/db";
import { withMutation } from "@/lib/http";
import { markNotificationRead } from "@/lib/notifications";
import { z } from "zod";

const readNotificationSchema = z.object({});

export const POST = withMutation<{ id: string }>(async ({ actor, params, body }) => {
  readNotificationSchema.parse(body);
  const notification = await markNotificationRead(getPrisma(), actor, params.id);
  return Response.json({ notification });
});
