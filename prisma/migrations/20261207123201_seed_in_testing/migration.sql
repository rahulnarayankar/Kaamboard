-- Make room at position 2, then rename the last column.
UPDATE "Status"
SET "position" = "position" + 1
WHERE "category" = 'DONE';

UPDATE "Status"
SET "name" = 'Completed'
WHERE "category" = 'DONE' AND "name" = 'Done';

INSERT INTO "Status" ("id", "name", "category", "position", "projectId")
SELECT project."id" || '-testing', 'In Testing', 'IN_TESTING', 2, project."id"
FROM "Project" AS project
WHERE NOT EXISTS (
  SELECT 1 FROM "Status" WHERE "Status"."projectId" = project."id" AND "Status"."category" = 'IN_TESTING'
);
