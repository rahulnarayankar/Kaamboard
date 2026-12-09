import "dotenv/config";
import { execFileSync } from "node:child_process";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { registerAccount } from "@/lib/auth";
import { createPrismaClient } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { createProject, removeProjectMember } from "@/lib/projects";
import { createSprint, startSprint } from "@/lib/sprints";
import { emptyDatabase } from "./database";

const adminUrl = process.env.DATABASE_URL;
const testUrl = adminUrl ? new URL(adminUrl) : null;

if (testUrl) {
  testUrl.pathname = "/kaamboard_test";
}

const databaseUrl = testUrl?.toString();
let db: PrismaClient;

async function ensureTestDatabase() {
  if (!adminUrl || !databaseUrl) {
    throw new Error("DATABASE_URL is not set.");
  }

  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  const existing = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", ["kaamboard_test"]);

  if (existing.rowCount === 0) {
    await client.query("CREATE DATABASE kaamboard_test");
  }

  await client.end();
  execFileSync("npx", ["prisma", "migrate", "deploy", "--config", "prisma7.config.ts"], {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "inherit",
  });
}

beforeAll(async () => {
  process.env.AUTH_SECRET ??= "c".repeat(32);
  process.env.APP_URL ??= "http://localhost:3000";
  await ensureTestDatabase();
  db = createPrismaClient(databaseUrl);
});

afterAll(async () => {
  await db?.$disconnect();
});

describe("concurrency invariants", () => {
  it("allows only one active sprint when two starts race", async () => {
    await emptyDatabase(db);
    const ada = await registerAccount(db, {
      name: "Ada Lovelace",
      email: "ada@example.com",
      password: "password123",
      workspaceName: "Analytical Engines",
    });
    const owner = {
      id: ada.user.id,
      name: ada.user.name,
      email: ada.user.email,
      role: "OWNER" as const,
      workspaceId: ada.user.workspaceId ?? "",
      workspaceName: ada.user.workspaceName ?? "",
    };
    const project = await createProject(db, owner, { name: "Website", key: "WEB" });
    const first = await createSprint(db, owner, project.id, {
      name: "Sprint 1",
      startsOn: "2026-12-01",
      endsOn: "2026-12-14",
    });
    const second = await createSprint(db, owner, project.id, {
      name: "Sprint 2",
      startsOn: "2026-12-15",
      endsOn: "2026-12-28",
    });

    const results = await Promise.allSettled([
      startSprint(db, owner, first.id),
      startSprint(db, owner, second.id),
    ]);
    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(AuthError);

    const active = await db.sprint.count({ where: { projectId: project.id, state: "ACTIVE" } });
    expect(active).toBe(1);
  });

  it("refuses to remove the last project owner", async () => {
    await emptyDatabase(db);
    const ada = await registerAccount(db, {
      name: "Ada Lovelace",
      email: "ada@example.com",
      password: "password123",
      workspaceName: "Analytical Engines",
    });
    const owner = {
      id: ada.user.id,
      name: ada.user.name,
      email: ada.user.email,
      role: "OWNER" as const,
      workspaceId: ada.user.workspaceId ?? "",
      workspaceName: ada.user.workspaceName ?? "",
    };
    const project = await createProject(db, owner, { name: "Website", key: "WEB" });

    await expect(removeProjectMember(db, owner, project.id, owner.id)).rejects.toThrow(/owner/i);
    const owners = await db.projectMember.count({
      where: { projectId: project.id, role: "OWNER" },
    });
    expect(owners).toBe(1);
  });
});
