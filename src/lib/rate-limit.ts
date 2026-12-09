import type { PrismaClient } from "@/generated/prisma/client";
import { AuthError } from "@/lib/errors";
import { readEnv } from "@/lib/env";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

type Bucket = {
  failures: number;
  resetAt: number;
};

/** In-memory fallback for unit tests without a database. */
const memoryBuckets = new Map<string, Bucket>();

export function loginRateKey(address: string, email: string) {
  return `${address}:${email.toLowerCase()}`;
}

export async function assertLoginAllowed(key: string, db?: PrismaClient, now = Date.now()) {
  const bucket = db ? await readDbBucket(db, key) : memoryBuckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    return;
  }

  if (bucket.failures >= MAX_FAILURES) {
    throw new AuthError("Too many sign-in attempts. Try again later.", 429);
  }
}

export async function recordLoginFailure(key: string, db?: PrismaClient, now = Date.now()) {
  if (!db) {
    const bucket = memoryBuckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      memoryBuckets.set(key, { failures: 1, resetAt: now + WINDOW_MS });
      return;
    }

    bucket.failures += 1;
    return;
  }

  const resetAt = new Date(now + WINDOW_MS);
  const current = await db.rateLimitBucket.findUnique({ where: { key } });

  if (!current || current.resetAt.getTime() <= now) {
    await db.rateLimitBucket.upsert({
      where: { key },
      create: { key, failures: 1, resetAt },
      update: { failures: 1, resetAt },
    });
    return;
  }

  await db.rateLimitBucket.update({
    where: { key },
    data: { failures: { increment: 1 } },
  });
}

export async function clearLoginFailures(key: string, db?: PrismaClient) {
  if (!db) {
    memoryBuckets.delete(key);
    return;
  }

  await db.rateLimitBucket.deleteMany({ where: { key } });
}

export function resetLoginRateLimit() {
  memoryBuckets.clear();
}

/**
 * Client IP for rate limiting. Only trusts X-Forwarded-For when TRUST_PROXY=1
 * (app behind a known reverse proxy). Otherwise forwarded headers are ignored.
 */
export function clientAddress(request: Request) {
  if (readEnv("TRUST_PROXY") !== "1") {
    return "direct";
  }

  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || "unknown";
}

async function readDbBucket(db: PrismaClient, key: string): Promise<Bucket | undefined> {
  const row = await db.rateLimitBucket.findUnique({ where: { key } });

  if (!row) {
    return undefined;
  }

  return { failures: row.failures, resetAt: row.resetAt.getTime() };
}
