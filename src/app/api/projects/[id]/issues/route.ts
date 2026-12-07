import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { jsonFromError, readJson } from "@/lib/http";
import { createIssue, listIssues } from "@/lib/issues";
import { assertSameOrigin } from "@/lib/origin";
import { createIssueSchema } from "@/lib/validation";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const actor = await requireCurrentUser();
    return Response.json(await listIssues(getPrisma(), actor, id));
  } catch (error) {
    return jsonFromError(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCurrentUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = createIssueSchema.parse(await readJson(request));
    const issue = await createIssue(getPrisma(), actor, id, input);
    return Response.json({ issue }, { status: 201 });
  } catch (error) {
    return jsonFromError(error);
  }
}
