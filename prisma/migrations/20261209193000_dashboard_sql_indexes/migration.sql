-- Support membership-scoped dashboard filters and SQL pagination.
CREATE INDEX "Project_workspaceId_archivedAt_idx" ON "Project"("workspaceId", "archivedAt");
CREATE INDEX "Issue_updatedAt_idx" ON "Issue"("updatedAt");
CREATE INDEX "Issue_dueAt_idx" ON "Issue"("dueAt");
