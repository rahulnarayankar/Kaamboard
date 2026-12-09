import { getPrisma } from "@/lib/db";
import { withActor, withMutation } from "@/lib/http";
import { addProjectMember, getProject, removeProjectMember } from "@/lib/projects";
import { projectMemberSchema, removeProjectMemberSchema } from "@/lib/validation";

export const GET = withActor<{ id: string }>(async ({ actor, params }) => {
  const result = await getProject(getPrisma(), actor, params.id);

  return Response.json({ members: result.members });
});

export const POST = withMutation<{ id: string }>(async ({ actor, params, body }) => {
  const input = projectMemberSchema.parse(body);
  await addProjectMember(getPrisma(), actor, params.id, input);

  return Response.json({ ok: true });
});

export const DELETE = withMutation<{ id: string }>(async ({ actor, params, body }) => {
  const input = removeProjectMemberSchema.parse(body);
  await removeProjectMember(getPrisma(), actor, params.id, input.userId);

  return Response.json({ ok: true });
});
