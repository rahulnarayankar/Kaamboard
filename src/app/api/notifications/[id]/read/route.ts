import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { markNotificationRead } from "@/lib/notifications";
import { assertSameOrigin } from "@/lib/origin";
import { z } from "zod";

const readNotificationSchema = z.object({});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    readNotificationSchema.parse(await readJson(request));
    const notification = await markNotificationRead(getPrisma(), actor, id);
    return Response.json({ notification });
  } catch (error) {
    return jsonFromError(error);
  }
}
