import type { PrismaClient } from "@/generated/prisma/client";

export async function emptyDatabase(db: PrismaClient) {
  await db.messageComment.deleteMany();
  await db.message.deleteMany();
  await db.notification.deleteMany();
  await db.activity.deleteMany();
  await db.attachment.deleteMany();
  await db.comment.deleteMany();
  await db.issue.deleteMany();
  await db.sprint.deleteMany();
  await db.status.deleteMany();
  await db.projectMember.deleteMany();
  await db.project.deleteMany();
  await db.invite.deleteMany();
  await db.passwordReset.deleteMany();
  await db.session.deleteMany();
  await db.membership.deleteMany();
  await db.user.deleteMany();
  await db.workspace.deleteMany();
}
