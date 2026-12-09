import { getPrisma } from "@/lib/db";
import { withActor, withMutation } from "@/lib/http";
import { createIssue, listIssues } from "@/lib/issues";
import { createIssueSchema } from "@/lib/validation";

export const GET = withActor<{ id: string }>(async ({ actor, params }) => {
  return Response.json(await listIssues(getPrisma(), actor, params.id));
});

export const POST = withMutation<{ id: string }>(async ({ actor, params, body }) => {
  const input = createIssueSchema.parse(body);
  const issue = await createIssue(getPrisma(), actor, params.id, input);
  return Response.json({ issue }, { status: 201 });
});
