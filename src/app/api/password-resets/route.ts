import { getPrisma } from "@/lib/db";
import { withMutation } from "@/lib/http";
import { createPasswordReset } from "@/lib/password-resets";
import { passwordResetSchema } from "@/lib/validation";

export const POST = withMutation(async ({ actor, body }) => {
  const input = passwordResetSchema.parse(body);
  const result = await createPasswordReset(getPrisma(), actor, input);

  return Response.json(result);
});
