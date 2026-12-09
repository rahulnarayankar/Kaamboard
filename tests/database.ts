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
  await db.chatPollVote.deleteMany();
  await db.chatPollOption.deleteMany();
  await db.chatPoll.deleteMany();
  await db.chatImage.deleteMany();
  await db.chatMessage.deleteMany();
  await db.chatMember.deleteMany();
  await db.chatRoom.deleteMany();
  await db.teamMember.deleteMany();
  await db.team.deleteMany();
  await db.membership.deleteMany();
  await db.mailOutbox.deleteMany();
  await db.rateLimitBucket.deleteMany();
  await db.user.deleteMany();
  await db.workspace.deleteMany();
}
