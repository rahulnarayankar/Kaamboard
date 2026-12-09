import "dotenv/config";
import { execFileSync } from "node:child_process";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { loginAccount, registerAccount } from "@/lib/auth";
import { createPrismaClient } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { acceptInvite, createInvite } from "@/lib/invites";
import { completePasswordReset, createPasswordReset } from "@/lib/password-resets";
import { listDashboardTasks } from "@/lib/dashboard-tasks";
import { createIssue } from "@/lib/issues";
import { addProjectMember, createProject, listProjects, updateProject } from "@/lib/projects";
import { createTeam, deleteTeam, listTeams } from "@/lib/teams";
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

describe("team and projects", () => {
  it("lets a second person join by invite and see only their projects", async () => {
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

    const web = await createProject(db, owner, { name: "Website", key: "WEB", description: "Public site" });
    const ops = await createProject(db, owner, { name: "Operations", key: "OPS" });
    const invite = await createInvite(db, owner, { email: "grace@example.com" });
    const token = new URL(invite.url).pathname.split("/").pop() ?? "";
    const grace = await acceptInvite(db, { token, name: "Grace Hopper", password: "password123" }, null);

    expect(grace.user.role).toBe("MEMBER");
    expect(await listProjects(db, memberActor(grace.user))).toEqual([]);

    await expect(createProject(db, memberActor(grace.user), { name: "Secret", key: "SEC" })).rejects.toMatchObject({
      status: 403,
    });
    await expect(createInvite(db, memberActor(grace.user), { email: "miles@example.com" })).rejects.toMatchObject({
      status: 403,
    });

    await addProjectMember(db, owner, web.id, { userId: grace.user.id, role: "MEMBER" });
    const visible = await listProjects(db, memberActor(grace.user));
    expect(visible.map((project) => project.key)).toEqual(["WEB"]);
    await expect(listProjects(db, memberActor(grace.user))).resolves.not.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: ops.id })]),
    );

    await expect(addProjectMember(db, memberActor(grace.user), web.id, { userId: owner.id, role: "MEMBER" })).rejects.toMatchObject({
      status: 403,
    });

    await addProjectMember(db, owner, web.id, { userId: grace.user.id, role: "OWNER" });
    const milesInvite = await createInvite(db, owner, { email: "miles@example.com" });
    const milesToken = new URL(milesInvite.url).pathname.split("/").pop() ?? "";
    const miles = await acceptInvite(db, { token: milesToken, name: "Miles Davis", password: "password123" }, null);
    await addProjectMember(db, memberActor(grace.user), web.id, { userId: miles.user.id, role: "MEMBER" });
    expect((await listProjects(db, memberActor(miles.user))).map((project) => project.key)).toEqual(["WEB"]);

    await expect(acceptInvite(db, { token, name: "Grace Hopper", password: "password123" }, null)).rejects.toBeInstanceOf(
      AuthError,
    );

    const expired = await createInvite(db, owner, { email: "expired@example.com" });
    const expiredToken = new URL(expired.url).pathname.split("/").pop() ?? "";
    await db.invite.update({
      where: { id: expired.invite.id },
      data: { expiresAt: new Date("2020-01-01T00:00:00Z") },
    });
    await expect(
      acceptInvite(db, { token: expiredToken, name: "Expired", password: "password123" }, null),
    ).rejects.toThrow(/expired/);

    const reset = await createPasswordReset(db, owner, { userId: grace.user.id });
    const resetToken = new URL(reset.url).pathname.split("/").pop() ?? "";
    await completePasswordReset(db, { token: resetToken, password: "newpassword" });
    await expect(loginAccount(db, { email: "grace@example.com", password: "password123" })).rejects.toMatchObject({
      status: 401,
    });
    await expect(loginAccount(db, { email: "grace@example.com", password: "newpassword" })).resolves.toMatchObject({
      user: { email: "grace@example.com" },
    });
    await expect(completePasswordReset(db, { token: resetToken, password: "anotherpassword" })).rejects.toThrow(/used/);

    const staleReset = await createPasswordReset(db, owner, { userId: miles.user.id });
    const staleToken = new URL(staleReset.url).pathname.split("/").pop() ?? "";
    await db.passwordReset.updateMany({
      where: { userId: miles.user.id, usedAt: null },
      data: { expiresAt: new Date("2020-01-01T00:00:00Z") },
    });
    await expect(completePasswordReset(db, { token: staleToken, password: "password123" })).rejects.toThrow(/expired/);

    const graceActor = memberActor(grace.user);
    const team = await createTeam(db, graceActor, { name: "Engineering", memberIds: [owner.id] });
    const listed = await listTeams(db, graceActor);
    expect(listed.map((item) => item.name)).toEqual(["Engineering"]);
    expect(listed[0]?.members.map((person) => person.name).sort()).toEqual(["Ada Lovelace", "Grace Hopper"]);
    expect(listed[0]?.canDelete).toBe(true);
    await expect(createTeam(db, graceActor, { name: "engineering" })).rejects.toMatchObject({ status: 400 });
    await expect(createTeam(db, graceActor, { name: "Outside", memberIds: ["missing-user"] })).rejects.toMatchObject({
      status: 400,
    });
    await expect(deleteTeam(db, memberActor(miles.user), team.id)).rejects.toMatchObject({ status: 403 });
    await deleteTeam(db, owner, team.id);
    expect(await listTeams(db, owner)).toEqual([]);
  });

  it("keeps team filter empty until a project is tagged, without granting project access", async () => {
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
    const web = await createProject(db, owner, { name: "Website", key: "WEB" });
    await createIssue(db, owner, web.id, { title: "Homepage" });
    const invite = await createInvite(db, owner, { email: "grace@example.com" });
    const token = new URL(invite.url).pathname.split("/").pop() ?? "";
    const grace = await acceptInvite(db, { token, name: "Grace Hopper", password: "password123" }, null);
    const graceActor = memberActor(grace.user);
    await addProjectMember(db, owner, web.id, { userId: grace.user.id, role: "MEMBER" });

    const marketing = await createTeam(db, graceActor, { name: "Marketing Team" });
    const untagged = await listDashboardTasks(db, graceActor, { teamId: marketing.id });
    expect(untagged.filterTeamName).toBe("Marketing Team");
    expect(untagged.teamId).toBe(marketing.id);
    expect(untagged.total).toBe(0);
    expect(untagged.tasks).toEqual([]);
    expect(untagged.teams.map((team) => team.name)).toContain("Marketing Team");

    const allWork = await listDashboardTasks(db, graceActor, {});
    expect(allWork.total).toBeGreaterThan(0);

    await updateProject(db, owner, web.id, { teamId: marketing.id });
    const tagged = await listDashboardTasks(db, graceActor, { teamId: marketing.id });
    expect(tagged.total).toBeGreaterThan(0);
    expect(tagged.tasks.every((task) => task.projectId === web.id)).toBe(true);

    const milesInvite = await createInvite(db, owner, { email: "miles@example.com" });
    const milesToken = new URL(milesInvite.url).pathname.split("/").pop() ?? "";
    const miles = await acceptInvite(db, { token: milesToken, name: "Miles Davis", password: "password123" }, null);
    await createTeam(db, owner, { name: "Sales", memberIds: [miles.user.id] });
    expect(await listProjects(db, memberActor(miles.user))).toEqual([]);
    const milesView = await listDashboardTasks(db, memberActor(miles.user), {});
    expect(milesView.total).toBe(0);
  });
});

function memberActor(user: { id: string; name: string; email: string; workspaceId: string | null; workspaceName: string | null }) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: "MEMBER" as const,
    workspaceId: user.workspaceId ?? "",
    workspaceName: user.workspaceName ?? "",
  };
}
