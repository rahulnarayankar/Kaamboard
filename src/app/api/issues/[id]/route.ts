import { getPrisma } from "@/lib/db";
import { withActor, withMutation } from "@/lib/http";
import { deleteIssue, getIssueById, updateIssue } from "@/lib/issues";
import { updateIssueSchema } from "@/lib/validation";

export const GET = withActor<{ id: string }>(async ({ actor, params }) => {
  return Response.json(await getIssueById(getPrisma(), actor, params.id));
});

export const PATCH = withMutation<{ id: string }>(async ({ actor, params, body }) => {
  const input = updateIssueSchema.parse(body);
  const issue = await updateIssue(getPrisma(), actor, params.id, input);
  return Response.json({ issue });
});

export const DELETE = withMutation<{ id: string }>(async ({ actor, params }) => {
  await deleteIssue(getPrisma(), actor, params.id);
  return Response.json({ ok: true });
});
