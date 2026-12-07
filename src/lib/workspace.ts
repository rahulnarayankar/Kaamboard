import type { PrismaClient } from "@/generated/prisma/client";
import type { requireCurrentUser } from "@/lib/auth";
import { AuthError } from "@/lib/errors";
import { canViewWorkspace } from "@/lib/permissions";

type Actor = Awaited<ReturnType<typeof requireCurrentUser>>;

export async function listWorkspaceMembers(db: PrismaClient, actor: Actor) {
  if (!canViewWorkspace(actor.role)) {
    throw new AuthError("Sign in to continue.", 401);
  }

  const memberships = await db.membership.findMany({
    where: { workspaceId: actor.workspaceId },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { user: { name: "asc" } },
  });

  return memberships.map((membership) => ({
    id: membership.user.id,
    name: membership.user.name,
    email: membership.user.email,
    role: membership.role,
  }));
}
