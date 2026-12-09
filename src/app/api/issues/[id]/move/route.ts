import { getPrisma } from "@/lib/db";
import { withMutation } from "@/lib/http";
import { moveIssue } from "@/lib/issues";
import { moveIssueSchema } from "@/lib/validation";

export const PATCH = withMutation<{ id: string }>(async ({ actor, params, body }) => {
  const input = moveIssueSchema.parse(body);
  const issue = await moveIssue(getPrisma(), actor, params.id, input);
  return Response.json({ issue });
});
