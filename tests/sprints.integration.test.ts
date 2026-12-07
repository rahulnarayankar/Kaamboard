import "dotenv/config";
import { execFileSync } from "node:child_process";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { registerAccount } from "@/lib/auth";
import { acceptInvite, createInvite } from "@/lib/invites";
import { createPrismaClient } from "@/lib/db";
import { createIssue, listIssues, updateIssue } from "@/lib/issues";
import { createProject } from "@/lib/projects";
import { completeSprint, createSprint, listSprints, startSprint } from "@/lib/sprints";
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
  await emptyDatabase(db);
}, 60_000);

afterAll(async () => {
  if (db) await emptyDatabase(db);
  await db?.$disconnect();
});

describe("backlog, sprints, and epics", () => {
  it("plans, starts, and completes a sprint without losing unfinished work", async () => {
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
    const web = await createProject(db, owner, { name: "Website", key: "WEB" });
    const epic = await createIssue(db, owner, web.id, { title: "Launch", type: "EPIC" });
    const done = await createIssue(db, owner, web.id, { title: "Write the homepage" });
    const open = await createIssue(db, owner, web.id, { title: "Check the links" });
    await updateIssue(db, owner, done.id, { parentId: epic.id });
    await expect(updateIssue(db, owner, epic.id, { parentId: done.id })).rejects.toMatchObject({ status: 400 });

    const first = await createSprint(db, owner, web.id, {
      name: "Week 1",
      goal: "Publish the homepage",
      startsOn: "2026-12-08",
      endsOn: "2026-12-12",
    });
    const second = await createSprint(db, owner, web.id, {
      name: "Week 2",
      startsOn: "2026-12-15",
      endsOn: "2026-12-19",
    });
    await updateIssue(db, owner, done.id, { sprintId: first.id });
    await updateIssue(db, owner, open.id, { sprintId: first.id });
    await startSprint(db, owner, first.id);
    await expect(startSprint(db, owner, second.id)).rejects.toMatchObject({ status: 400 });

    const listed = await listIssues(db, owner, web.id);
    const finished = listed.statuses.find((status) => status.category === "DONE");
    await updateIssue(db, owner, done.id, { statusId: finished?.id });
    const closed = await completeSprint(db, owner, first.id, { destination: "backlog" });
    expect(closed.moved).toBe(1);
    expect(closed.kept).toBe(1);

    const after = await listIssues(db, owner, web.id);
    expect(after.issues.find((issue) => issue.id === open.id)?.sprint).toBeNull();
    expect(after.issues.find((issue) => issue.id === done.id)?.sprint?.id).toBe(first.id);
    expect(after.issues.find((issue) => issue.id === done.id)?.parent?.title).toBe("Launch");
    expect((await listSprints(db, owner, web.id)).find((sprint) => sprint.id === first.id)?.state).toBe("COMPLETED");

    const invite = await createInvite(db, owner, { email: "grace@example.com" });
    const token = new URL(invite.url).pathname.split("/").pop() ?? "";
    const grace = await acceptInvite(db, { token, name: "Grace Hopper", password: "password123" }, null);
    await expect(
      listSprints(
        db,
        {
          ...owner,
          id: grace.user.id,
          name: grace.user.name,
          email: grace.user.email,
          role: "MEMBER",
          workspaceId: grace.user.workspaceId ?? "",
        },
        web.id,
      ),
    ).rejects.toMatchObject({ status: 404 });
  });
});
