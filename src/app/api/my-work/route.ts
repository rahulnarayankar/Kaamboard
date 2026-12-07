import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError } from "@/lib/http";
import { listMyWork } from "@/lib/my-work";
import { listNotifications } from "@/lib/notifications";
import { canViewWorkspace } from "@/lib/permissions";

export async function GET() {
  try {
    const actor = await requireCurrentUser();

    if (!canViewWorkspace(actor.role)) {
      return Response.json({ groups: [], notifications: [] });
    }

    const db = getPrisma();
    const [groups, notifications] = await Promise.all([listMyWork(db, actor), listNotifications(db, actor)]);
    return Response.json({ groups, notifications });
  } catch (error) {
    return jsonFromError(error);
  }
}
