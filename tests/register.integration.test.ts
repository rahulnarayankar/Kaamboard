import "dotenv/config";
import { execFileSync } from "node:child_process";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { registerAccount } from "@/lib/auth";
import { createPrismaClient } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { hashSessionToken } from "@/lib/session-token";
import { emptyDatabase } from "./database";

const adminUrl = process.env.DATABASE_URL;
const testUrl = adminUrl ? new URL(adminUrl) : null;

if (testUrl) {
  testUrl.pathname = "/kaamboard_test";
}

const databaseUrl = testUrl?.toString();
let db: PrismaClient | undefined;

async function ensureTestDatabase() {
  if (!adminUrl || !databaseUrl) {
    throw new Error("DATABASE_URL is not set.");
  }

  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  const existing = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [
    "kaamboard_test",
  ]);

  if (existing.rowCount === 0) {
    await client.query("CREATE DATABASE kaamboard_test");
  }

  await client.end();
  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "inherit",
  });
}

beforeAll(async () => {
  process.env.AUTH_SECRET ??= "c".repeat(32);
  await ensureTestDatabase();
  db = createPrismaClient(databaseUrl);
  await emptyDatabase(db);
}, 60_000);

afterAll(async () => {
  if (db) await emptyDatabase(db);
  await db?.$disconnect();
});

describe("registration", () => {
  it("lets one account in and rejects a second, even when both arrive together", async () => {
    if (!db) throw new Error("Database client was not created.");

    const results = await Promise.allSettled([
      registerAccount(db, {
        name: "Ada",
        email: "ada@example.com",
        password: "password123",
        workspaceName: "Acme",
      }),
      registerAccount(db, {
        name: "Grace",
        email: "grace@example.com",
        password: "password123",
        workspaceName: "Other",
      }),
    ]);

    const created = results.find((result) => result.status === "fulfilled");
    const rejected = results.find((result) => result.status === "rejected");

    expect(created?.status).toBe("fulfilled");
    expect(rejected?.status).toBe("rejected");

    if (created?.status !== "fulfilled" || rejected?.status !== "rejected") {
      return;
    }

    expect(rejected.reason).toBeInstanceOf(AuthError);
    expect((rejected.reason as AuthError).status).toBe(403);
    expect(created.value.user.role).toBe("OWNER");
    expect(await db.user.count()).toBe(1);
    expect(await db.workspace.count()).toBe(1);

    const stored = await db.session.findFirstOrThrow();
    expect(stored.tokenHash).toBe(hashSessionToken(created.value.token));
    expect(stored.tokenHash).not.toBe(created.value.token);

    await expect(
      registerAccount(db, {
        name: "Lin",
        email: "lin@example.com",
        password: "password123",
        workspaceName: "Later",
      }),
    ).rejects.toMatchObject({ status: 403 });
  }, 60_000);
});
