import { AuthError } from "@/lib/errors";
import { readEnv } from "@/lib/env";

export function assertSameOrigin(request: Request) {
  const appUrl = readEnv("APP_URL");

  if (!appUrl) {
    throw new AuthError("APP_URL is not set.", 500);
  }

  let expected: string;

  try {
    expected = new URL(appUrl).origin;
  } catch {
    throw new AuthError("APP_URL is invalid.", 500);
  }

  if (request.headers.get("origin") !== expected) {
    throw new AuthError("The request origin was rejected.", 403);
  }
}
