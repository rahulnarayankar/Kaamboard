import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError } from "@/lib/http";
import { listWorkspaceMembers } from "@/lib/workspace";

export async function GET() {
  try {
    const actor = await requireCurrentUser();
    const members = await listWorkspaceMembers(getPrisma(), actor);

    return Response.json({ members });
  } catch (error) {
    return jsonFromError(error);
  }
}
