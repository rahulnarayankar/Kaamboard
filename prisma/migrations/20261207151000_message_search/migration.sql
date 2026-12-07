ALTER TABLE "Message" ADD COLUMN "search" tsvector
GENERATED ALWAYS AS (
  setweight(to_tsvector('english', coalesce("title", '')), 'A') ||
  setweight(to_tsvector('english', coalesce("body", '')), 'B')
) STORED;

CREATE INDEX "Message_search_idx" ON "Message" USING GIN ("search");

ALTER TABLE "MessageComment" ADD COLUMN "search" tsvector
GENERATED ALWAYS AS (
  to_tsvector('english', coalesce("body", ''))
) STORED;

CREATE INDEX "MessageComment_search_idx" ON "MessageComment" USING GIN ("search");
