CREATE TYPE "ChatMessageKind" AS ENUM ('TEXT', 'IMAGE', 'CODE', 'POLL');

ALTER TABLE "ChatMessage" ADD COLUMN "kind" "ChatMessageKind" NOT NULL DEFAULT 'TEXT';
ALTER TABLE "ChatMessage" ADD COLUMN "language" TEXT NOT NULL DEFAULT '';

CREATE TABLE "ChatImage" (
    "id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,

    CONSTRAINT "ChatImage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ChatImage_storageKey_key" ON "ChatImage"("storageKey");
CREATE UNIQUE INDEX "ChatImage_messageId_key" ON "ChatImage"("messageId");

ALTER TABLE "ChatImage" ADD CONSTRAINT "ChatImage_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "ChatMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ChatPoll" (
    "id" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,

    CONSTRAINT "ChatPoll_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ChatPoll_messageId_key" ON "ChatPoll"("messageId");

ALTER TABLE "ChatPoll" ADD CONSTRAINT "ChatPoll_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "ChatMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ChatPollOption" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "pollId" TEXT NOT NULL,

    CONSTRAINT "ChatPollOption_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ChatPollOption_pollId_idx" ON "ChatPollOption"("pollId");

ALTER TABLE "ChatPollOption" ADD CONSTRAINT "ChatPollOption_pollId_fkey" FOREIGN KEY ("pollId") REFERENCES "ChatPoll"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ChatPollVote" (
    "id" TEXT NOT NULL,
    "optionId" TEXT NOT NULL,
    "pollId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "ChatPollVote_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ChatPollVote_pollId_userId_key" ON "ChatPollVote"("pollId", "userId");
CREATE INDEX "ChatPollVote_optionId_idx" ON "ChatPollVote"("optionId");

ALTER TABLE "ChatPollVote" ADD CONSTRAINT "ChatPollVote_optionId_fkey" FOREIGN KEY ("optionId") REFERENCES "ChatPollOption"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ChatPollVote" ADD CONSTRAINT "ChatPollVote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
