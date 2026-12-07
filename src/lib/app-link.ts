import { AuthError } from "@/lib/errors";
import { readEnv } from "@/lib/env";

export function appLink(path: string) {
  const appUrl = readEnv("APP_URL");

  if (!appUrl) {
    throw new AuthError("APP_URL is not set.", 500);
  }

  return `${appUrl.replace(/\/$/, "")}${path}`;
}
