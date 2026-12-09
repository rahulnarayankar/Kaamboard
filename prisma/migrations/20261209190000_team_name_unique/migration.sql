-- Team names are unique per workspace, case-insensitive.
-- Teams group people and may tag projects; they do not grant project access.
CREATE UNIQUE INDEX "Team_workspaceId_lower_name_key"
ON "Team" ("workspaceId", lower("name"));
