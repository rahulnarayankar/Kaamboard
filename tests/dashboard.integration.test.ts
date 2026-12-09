import "dotenv/config";
import { execFileSync } from "node:child_process";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { registerAccount } from "@/lib/auth";
import { createPrismaClient } from "@/lib/db";
import { dashboardPageSize, listDashboardTasks } from "@/lib/dashboard-tasks";
import { createIssue } from "@/lib/issues";
import { createProject, updateProject } from "@/lib/projects";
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

describe("dashboard SQL list", () => {
  it("excludes archived projects and paginates in SQL", async () => {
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

    const active = await createProject(db, owner, { name: "Website", key: "WEB" });
    const archived = await createProject(db, owner, { name: "Legacy", key: "LEG" });
    await updateProject(db, owner, archived.id, { archived: true });

    await createIssue(db, owner, active.id, { title: "Keep me" });
    await createIssue(db, owner, archived.id, { title: "Hide me" });

    const listed = await listDashboardTasks(db, owner, {});
    expect(listed.total).toBe(1);
    expect(listed.hasWork).toBe(true);
    expect(listed.tasks).toHaveLength(1);
    expect(listed.tasks[0]?.title).toBe("Keep me");
    expect(listed.projects.map((project) => project.name)).toEqual(["Website"]);
    expect(listed.summary.open).toBe(1);

    for (let index = 0; index < dashboardPageSize + 3; index += 1) {
      await createIssue(db, owner, active.id, { title: `Task ${index + 2}` });
    }

    const pageOne = await listDashboardTasks(db, owner, { page: 1, sort: "work", dir: "asc" });
    expect(pageOne.total).toBe(dashboardPageSize + 4);
    expect(pageOne.pageCount).toBe(2);
    expect(pageOne.tasks).toHaveLength(dashboardPageSize);

    const pageTwo = await listDashboardTasks(db, owner, { page: 2, sort: "work", dir: "asc" });
    expect(pageTwo.page).toBe(2);
    expect(pageTwo.tasks).toHaveLength(4);
    expect(pageTwo.tasks.every((task) => task.projectId === active.id)).toBe(true);

    const search = await listDashboardTasks(db, owner, { q: "Keep me" });
    expect(search.total).toBe(1);
    expect(search.tasks[0]?.title).toBe("Keep me");
  });
});
