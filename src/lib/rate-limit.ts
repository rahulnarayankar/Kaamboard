import { AuthError } from "@/lib/errors";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

type Bucket = {
  failures: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();

export function loginRateKey(address: string, email: string) {
  return `${address}:${email}`;
}

export function assertLoginAllowed(key: string, now = Date.now()) {
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    return;
  }

  if (bucket.failures >= MAX_FAILURES) {
    throw new AuthError("Too many sign-in attempts. Try again later.", 429);
  }
}

export function recordLoginFailure(key: string, now = Date.now()) {
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { failures: 1, resetAt: now + WINDOW_MS });
    return;
  }

  bucket.failures += 1;
}

export function clearLoginFailures(key: string) {
  buckets.delete(key);
}

export function resetLoginRateLimit() {
  buckets.clear();
}

export function clientAddress(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || "unknown";
}
