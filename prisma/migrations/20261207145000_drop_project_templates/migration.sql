-- DropForeignKey
ALTER TABLE "ProjectTemplate" DROP CONSTRAINT "ProjectTemplate_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "ProjectTemplate" DROP CONSTRAINT "ProjectTemplate_createdById_fkey";

-- DropTable
DROP TABLE "ProjectTemplate";
