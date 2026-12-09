-- At most one ACTIVE sprint per project.
CREATE UNIQUE INDEX "Sprint_projectId_active_key" ON "Sprint"("projectId") WHERE state = 'ACTIVE';
CREATE INDEX "Sprint_projectId_state_idx" ON "Sprint"("projectId", "state");
