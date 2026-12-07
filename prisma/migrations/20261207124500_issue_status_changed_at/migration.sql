ALTER TABLE "Issue" ADD COLUMN "statusChangedAt" TIMESTAMP(3);
UPDATE "Issue" SET "statusChangedAt" = "createdAt";
ALTER TABLE "Issue" ALTER COLUMN "statusChangedAt" SET NOT NULL;
ALTER TABLE "Issue" ALTER COLUMN "statusChangedAt" SET DEFAULT CURRENT_TIMESTAMP;
