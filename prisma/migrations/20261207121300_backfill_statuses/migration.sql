-- Existing projects were created before statuses existed.
INSERT INTO "Status" ("id", "name", "category", "position", "projectId")
SELECT "id" || '-todo', 'To do', 'TODO', 0, "id" FROM "Project" AS project
WHERE NOT EXISTS (SELECT 1 FROM "Status" WHERE "Status"."projectId" = project."id" AND "Status"."category" = 'TODO');

INSERT INTO "Status" ("id", "name", "category", "position", "projectId")
SELECT "id" || '-progress', 'In progress', 'IN_PROGRESS', 1, "id" FROM "Project" AS project
WHERE NOT EXISTS (SELECT 1 FROM "Status" WHERE "Status"."projectId" = project."id" AND "Status"."category" = 'IN_PROGRESS');

INSERT INTO "Status" ("id", "name", "category", "position", "projectId")
SELECT "id" || '-done', 'Done', 'DONE', 2, "id" FROM "Project" AS project
WHERE NOT EXISTS (SELECT 1 FROM "Status" WHERE "Status"."projectId" = project."id" AND "Status"."category" = 'DONE');
