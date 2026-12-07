import "dotenv/config";
import { execFileSync } from "node:child_process";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { registerAccount } from "@/lib/auth";
import { createPrismaClient } from "@/lib/db";
import { acceptInvite, createInvite } from "@/lib/invites";
import { addComment, createIssue, getIssue, updateIssue } from "@/lib/issues";
import { sendMail } from "@/lib/mail";
import { mentionedUserIds } from "@/lib/mentions";
import { listMyWork } from "@/lib/my-work";
import { listNotifications, markNotificationRead } from "@/lib/notifications";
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
  delete process.env.SMTP_URL;
  await ensureTestDatabase();
  db = createPrismaClient(databaseUrl);
  await emptyDatabase(db);
}, 60_000);

afterAll(async () => {
  if (db) await emptyDatabase(db);
  await db?.$disconnect();
});

describe("daily use", () => {
  it("matches a full name and skips the author", () => {
    const members = [
      { id: "ada", name: "Ada" },
      { id: "lovelace", name: "Ada Lovelace" },
    ];
    expect(mentionedUserIds("@Ada Lovelace, please look", members, "grace")).toEqual(["lovelace"]);
    expect(mentionedUserIds("@Ada Lovelace", members, "lovelace")).toEqual([]);
  });

  it("records changes, notifies a mention, and keeps search inside the member's projects", async () => {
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

    const yesterday = new Date();
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const issue = await createIssue(db, owner, web.id, {
      title: "Fix the homepage",
      assigneeId: grace.id,
      dueAt: yesterday.toISOString().slice(0, 10),
    });
    await createIssue(db, owner, web.id, { title: "Write the notes", assigneeId: grace.id });
    await updateIssue(db, owner, issue.id, { title: "Fix the landing page" });
    const viewed = await getIssue(db, owner, web.id, issue.number);
    expect(viewed.issue.activities.some((entry) => entry.field === "Issue" && entry.newValue === "Fix the homepage")).toBe(true);
    expect(
      viewed.issue.activities.some(
        (entry) => entry.field === "Title" && entry.oldValue === "Fix the homepage" && entry.newValue === "Fix the landing page",
      ),
    ).toBe(true);

    await addComment(db, grace, issue.id, { body: "@Ada Lovelace please review the landing page" });
    const adaNotes = await listNotifications(db, owner);
    expect(adaNotes).toHaveLength(1);
    expect(adaNotes[0]?.body).toContain("mentioned you on WEB-");
    expect(await listNotifications(db, grace)).toHaveLength(0);
    await markNotificationRead(db, owner, adaNotes[0]?.id ?? "");
    expect((await listNotifications(db, owner))[0]?.read).toBe(true);
    await expect(markNotificationRead(db, grace, adaNotes[0]?.id ?? "")).rejects.toMatchObject({ status: 404 });

    const hidden = await createIssue(db, owner, ops.id, { title: "Zephyr catalog" });
    expect(await searchWork(db, grace, "Zephyr")).toEqual([]);
    const ownerHits = await searchWork(db, owner, "Zephyr");
    expect(ownerHits.map((hit) => hit.id)).toEqual([hidden.id]);

    await addComment(db, grace, issue.id, { body: "The quicksilver note is ready" });
    const commentHits = await searchWork(db, grace, "quicksilver");
    expect(commentHits.map((hit) => hit.id)).toEqual([issue.id]);
    expect(commentHits[0]?.inComment).toBe(true);
    expect(commentHits[0]?.inIssue).toBe(false);
    expect((await searchWork(db, grace, "Zephyr catalog")).map((hit) => hit.projectId)).not.toContain(ops.id);

    const work = await listMyWork(db, grace);
    expect(work.find((group) => group.id === "overdue")?.issues.map((item) => item.id)).toEqual([issue.id]);
    expect(work.find((group) => group.id === "none")?.issues.map((item) => item.title)).toEqual(["Write the notes"]);
    expect(work.some((group) => group.issues.some((item) => item.projectId === ops.id))).toBe(false);

    expect(await sendMail({ to: "ada@example.com", subject: "Hello", text: "Hello" })).toEqual({ sent: false });
  });
});