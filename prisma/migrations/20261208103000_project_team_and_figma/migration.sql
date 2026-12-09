ALTER TABLE "Project" ADD COLUMN "figmaUrl" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Project" ADD COLUMN "teamId" TEXT;

CREATE INDEX "Project_teamId_idx" ON "Project"("teamId");

ALTER TABLE "Project" ADD CONSTRAINT "Project_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;
