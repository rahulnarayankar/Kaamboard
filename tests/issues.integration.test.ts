import "dotenv/config";
import { execFileSync } from "node:child_process";
import { mkdtemp, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { registerAccount } from "@/lib/auth";
import { createPrismaClient } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { acceptInvite, createInvite } from "@/lib/invites";
import {
  addAttachment,
  addComment,
  createIssue,
  deleteIssue,
  getIssue,
  listIssues,
  moveIssue,
  openAttachment,
  updateIssue,
} from "@/lib/issues";
import { createProject } from "@/lib/projects";
import { contentDisposition, readStoredFile, safeImageType } from "@/lib/storage";
import { emptyDatabase } from "./database";

const adminUrl = process.env.DATABASE_URL;
const testUrl = adminUrl ? new URL(adminUrl) : null;

if (testUrl) {
  testUrl.pathname = "/kaamboard_test";
}

const databaseUrl = testUrl?.toString();
let db: PrismaClient;

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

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
  process.env.UPLOAD_DIR = await mkdtemp(path.join(tmpdir(), "kaamboard-uploads-"));
  process.env.MAX_UPLOAD_MB = "20";
  await ensureTestDatabase();
  db = createPrismaClient(databaseUrl);
  await emptyDatabase(db);
}, 60_000);

afterAll(async () => {
  if (db) await emptyDatabase(db);
  await db?.$disconnect();
});

describe("issues, comments, and files", () => {
  it("recognises safe images and forces every other file to download", () => {
    expect(safeImageType(png)).toBe("image/png");
    expect(safeImageType(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>"))).toBeNull();
    expect(safeImageType(Buffer.from("<html><script>alert(1)</script></html>"))).toBeNull();
    expect(contentDisposition("shot.png", true)).toBe('inline; filename="shot.png"');
    expect(contentDisposition("page.html", false)).toContain("attachment");
  });

  it("lets two members create, assign, comment on, and complete an issue", async () => {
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
    const { addProjectMember } = await import("@/lib/projects");
    await addProjectMember(db, owner, web.id, { userId: grace.id, role: "MEMBER" });

    const [first, second] = await Promise.all([
      createIssue(db, owner, web.id, { title: "First", assigneeId: grace.id }),
      createIssue(db, grace, web.id, { title: "Second" }),
    ]);
    expect(new Set([first.number, second.number]).size).toBe(2);

    await expect(createIssue(db, owner, web.id, { title: "Stranger", assigneeId: "missing-user" })).rejects.toMatchObject({
      status: 400,
    });

    const created = await createIssue(db, owner, web.id, {
      title: "Homepage",
      description: "Write the first page",
      type: "STORY",
      priority: "HIGH",
      assigneeId: grace.id,
      dueAt: "2026-12-20",
    });
    await addComment(db, grace, created.id, { body: "I can take this." });
    const listed = await listIssues(db, grace, web.id);
    const done = listed.statuses.find((status) => status.category === "DONE");
    const completed = await updateIssue(db, grace, created.id, { statusId: done?.id });
    expect(completed.status.name).toBe("Completed");

    const progress = listed.statuses.find((status) => status.category === "IN_PROGRESS");
    const todo = listed.statuses.find((status) => status.category === "TODO");
    await moveIssue(db, grace, created.id, { statusId: progress?.id ?? "", index: 0 });
    const queued = await createIssue(db, owner, web.id, { title: "Later" });
    const earlier = await createIssue(db, grace, web.id, { title: "Sooner" });
    await moveIssue(db, owner, earlier.id, { statusId: todo?.id ?? "", index: 0 });
    const ordered = await listIssues(db, grace, web.id);
    const todoTitles = ordered.issues.filter((issue) => issue.status.category === "TODO").map((issue) => issue.title);
    expect(todoTitles[0]).toBe("Sooner");
    expect(ordered.issues.find((issue) => issue.id === created.id)?.status.category).toBe("IN_PROGRESS");
    expect(ordered.issues.find((issue) => issue.id === queued.id)?.status.category).toBe("TODO");
    await expect(moveIssue(db, owner, created.id, { statusId: "missing-status", index: 0 })).rejects.toMatchObject({
      status: 400,
    });
    await moveIssue(db, grace, created.id, { statusId: done?.id ?? "", index: 0 });

    const opened = await getIssue(db, owner, web.id, created.number);
    expect(opened.issue.assignee?.name).toBe("Grace Hopper");
    expect(opened.issue.comments[0]?.body).toBe("I can take this.");
    expect(opened.issue.status.category).toBe("DONE");

    const screenshot = await addAttachment(db, grace, created.id, {
      filename: "screenshot.png",
      bytes: png,
      contentType: "image/png",
    });
    const stored = await readStoredFile(
      (await db.attachment.findUniqueOrThrow({ where: { id: screenshot.id } })).storageKey,
    );
    expect(stored.equals(png)).toBe(true);
    const image = await openAttachment(db, owner, screenshot.id);
    expect(image.headers["Content-Type"]).toBe("image/png");
    expect(image.headers["Content-Disposition"]).toContain("inline");

    const html = await addAttachment(db, owner, created.id, {
      filename: "page.html",
      bytes: Buffer.from("<html><script>alert(1)</script></html>"),
      contentType: "text/html",
    });
    const svg = await addAttachment(db, owner, created.id, {
      filename: "icon.svg",
      bytes: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>"),
      contentType: "image/svg+xml",
    });
    const htmlFile = await openAttachment(db, grace, html.id);
    const svgFile = await openAttachment(db, grace, svg.id);
    expect(htmlFile.headers["Content-Type"]).toBe("application/octet-stream");
    expect(htmlFile.headers["Content-Disposition"]).toContain("attachment");
    expect(svgFile.headers["Content-Disposition"]).toContain("attachment");

    const hidden = await createIssue(db, owner, ops.id, { title: "Private" });
    const hiddenFile = await addAttachment(db, owner, hidden.id, {
      filename: "secret.png",
      bytes: png,
      contentType: "image/png",
    });
    await expect(getIssue(db, grace, ops.id, hidden.number)).rejects.toBeInstanceOf(AuthError);
    await expect(moveIssue(db, grace, hidden.id, { statusId: progress?.id ?? "", index: 0 })).rejects.toMatchObject({
      status: 404,
    });
    await expect(openAttachment(db, grace, hiddenFile.id)).rejects.toMatchObject({ status: 404 });

    const previousLimit = process.env.MAX_UPLOAD_MB;
    process.env.MAX_UPLOAD_MB = "0.0001";
    await expect(
      addAttachment(db, owner, created.id, { filename: "big.bin", bytes: Buffer.alloc(200), contentType: "application/octet-stream" }),
    ).rejects.toMatchObject({ status: 400 });
    process.env.MAX_UPLOAD_MB = previousLimit;

    const story = await createIssue(db, owner, web.id, { title: "Checkout", type: "STORY", points: 5 });
    const subtask = await createIssue(db, grace, web.id, {
      title: "Save the card",
      type: "SUBTASK",
      parentId: story.id,
    });
    await expect(createIssue(db, owner, web.id, { title: "Loose", type: "SUBTASK" })).rejects.toMatchObject({ status: 400 });
    await expect(createIssue(db, owner, web.id, { title: "Epic points", type: "EPIC", points: 3 })).rejects.toMatchObject({
      status: 400,
    });
    const openedStory = await getIssue(db, grace, web.id, story.number);
    expect(openedStory.issue.points).toBe(5);
    expect(openedStory.issue.children.map((child) => child.number)).toEqual([subtask.number]);
    const { createSprint } = await import("@/lib/sprints");
    const sprint = await createSprint(db, owner, web.id, {
      name: "Checkout week",
      goal: "",
      startsOn: "2026-12-08",
      endsOn: "2026-12-12",
    });
    await updateIssue(db, owner, story.id, { sprintId: sprint.id });
    const followed = await db.issue.findUniqueOrThrow({ where: { id: subtask.id } });
    expect(followed.sprintId).toBe(sprint.id);
    await expect(updateIssue(db, owner, story.id, { type: "EPIC" })).rejects.toMatchObject({ status: 400 });
    await deleteIssue(db, owner, story.id);
    await expect(getIssue(db, owner, web.id, subtask.number)).rejects.toBeInstanceOf(AuthError);

    const key = (await db.attachment.findUniqueOrThrow({ where: { id: screenshot.id } })).storageKey;
    await deleteIssue(db, owner, created.id);
    await expect(stat(path.join(process.env.UPLOAD_DIR ?? "", key))).rejects.toMatchObject({ code: "ENOENT" });
  });
});