import { createHash, randomBytes } from "node:crypto";
import { readEnv } from "@/lib/env";

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function createSessionToken() {
  return randomBytes(32).toString("base64url");
}

export function hashSessionToken(token: string) {
  const secret = readEnv("AUTH_SECRET");

  if (!secret) {
    throw new Error("AUTH_SECRET is not set.");
  }

  return createHash("sha256").update(`${secret}.${token}`).digest("hex");
}
