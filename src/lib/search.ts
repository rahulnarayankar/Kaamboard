import type { PrismaClient } from "@/generated/prisma/client";
import type { requireCurrentUser } from "@/lib/auth";

type Actor = Awaited<ReturnType<typeof requireCurrentUser>>;

type SearchRow = {
  kind: string;
  id: string;
  number: number | null;
  title: string;
  projectId: string;
  projectKey: string;
  projectName: string;
  inIssue: boolean;
  inComment: boolean;
};

export async function searchWork(db: PrismaClient, actor: Actor, query: string) {
  const text = query.trim();

  if (text.length < 2) {
    return [];
  }

  const rows = await db.$queryRaw<SearchRow[]>`
    SELECT * FROM (
      SELECT
        'issue'::text AS kind,
        issue.id,
        issue.number,
        issue.title,
        project.id AS "projectId",
        project.key AS "projectKey",
        project.name AS "projectName",
        (issue.search @@ plainto_tsquery('english', ${text})) AS "inIssue",
        EXISTS (
          SELECT 1 FROM "Comment" comment
          WHERE comment."issueId" = issue.id
            AND comment.search @@ plainto_tsquery('english', ${text})
        ) AS "inComment"
      FROM "Issue" issue
      JOIN "Project" project ON project.id = issue."projectId" AND project."workspaceId" = ${actor.workspaceId}
      JOIN "ProjectMember" member ON member."projectId" = project.id AND member."userId" = ${actor.id}
      WHERE issue.search @@ plainto_tsquery('english', ${text})
        OR EXISTS (
          SELECT 1 FROM "Comment" comment
          WHERE comment."issueId" = issue.id
            AND comment.search @@ plainto_tsquery('english', ${text})
        )

      UNION ALL

      SELECT
        'message'::text,
        message.id,
        NULL::integer,
        message.title,
        project.id,
        project.key,
        project.name,
        (message.search @@ plainto_tsquery('english', ${text})),
        EXISTS (
          SELECT 1 FROM "MessageComment" comment
          WHERE comment."messageId" = message.id
            AND comment.search @@ plainto_tsquery('english', ${text})
        )
      FROM "Message" message
      JOIN "Project" project ON project.id = message."projectId" AND project."workspaceId" = ${actor.workspaceId}
      JOIN "ProjectMember" member ON member."projectId" = project.id AND member."userId" = ${actor.id}
      WHERE message.search @@ plainto_tsquery('english', ${text})
        OR EXISTS (
          SELECT 1 FROM "MessageComment" comment
          WHERE comment."messageId" = message.id
            AND comment.search @@ plainto_tsquery('english', ${text})
        )
    ) matches
    ORDER BY kind ASC, number ASC NULLS LAST
    LIMIT 20
  `;

  return rows.map((row) => ({
    kind: row.kind === "message" ? ("message" as const) : ("issue" as const),
    id: row.id,
    number: row.number === null ? null : Number(row.number),
    title: row.title,
    projectId: row.projectId,
    projectKey: row.projectKey,
    projectName: row.projectName,
    inIssue: Boolean(row.inIssue),
    inComment: Boolean(row.inComment),
  }));
}
