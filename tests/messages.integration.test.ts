import "dotenv/config";
import { execFileSync } from "node:child_process";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { registerAccount } from "@/lib/auth";
import { createPrismaClient } from "@/lib/db";
import { acceptInvite, createInvite } from "@/lib/invites";
import { addMessageComment, createMessage, getMessage, listMessages } from "@/lib/messages";
import { addProjectMember, createProject } from "@/lib/projects";
import { searchWork } from "@/lib/search";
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

describe("message board", () => {
  it("lets a project member post and comment, and hides the board from everyone else", async () => {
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
    const ops = await createProject(db, owner, { name: "Operations", key: "OPS" });
    const invite = await createInvite(db, owner, { email: "grace@example.com" });
    const token = new URL(invite.url).pathname.split("/").pop() ?? "";
    const graceAccount = await acceptInvite(db, { token, name: "Grace Hopper", password: "password123" }, null);
    const grace = {
      id: graceAccount.user.id,
      name: graceAccount.user.name,
      email: graceAccount.user.email,
      role: "MEMBER" as const,
      workspaceId: graceAccount.user.workspaceId ?? "",
      workspaceName: graceAccount.user.workspaceName ?? "",
    };
    await addProjectMember(db, owner, web.id, { userId: grace.id, role: "MEMBER" });

    const message = await createMessage(db, grace, web.id, { title: "Launch notes", body: "The homepage is ready." });
    await addMessageComment(db, owner, message.id, { body: "I will review it today." });
    const opened = await getMessage(db, grace, message.id);
    expect(opened.message.comments).toHaveLength(1);
    expect(opened.message.comments[0]?.author.name).toBe("Ada Lovelace");

    const listed = await listMessages(db, grace, web.id);
    expect(listed.messages.map((item) => item.title)).toEqual(["Launch notes"]);
    expect(listed.messages[0]?.commentCount).toBe(1);

    const hidden = await createMessage(db, owner, ops.id, { title: "Ops only" });
    await expect(listMessages(db, grace, ops.id)).rejects.toMatchObject({ status: 404 });
    await expect(getMessage(db, grace, hidden.id)).rejects.toMatchObject({ status: 404 });
    expect((await listMessages(db, owner, ops.id)).messages.map((item) => item.id)).toEqual([hidden.id]);
    const found = await searchWork(db, grace, "homepage");
    expect(found.find((hit) => hit.id === message.id)?.kind).toBe("message");
    expect(await searchWork(db, grace, "Ops only")).toEqual([]);
  });
});