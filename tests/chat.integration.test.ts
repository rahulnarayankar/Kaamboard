import "dotenv/config";
import { execFileSync } from "node:child_process";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { registerAccount } from "@/lib/auth";
import {
  addChatMembers,
  deleteChatMessage,
  getChatRoom,
  listChat,
  openChatImage,
  openDirectChat,
  openGroupChat,
  postChatImage,
  postChatMessage,
  syncChatRoom,
  voteChatPoll,
} from "@/lib/chat";
import { getPersonProfile, openAvatar, saveOwnAvatar, updateOwnProfile } from "@/lib/profile";
import { createPrismaClient } from "@/lib/db";
import { acceptInvite, createInvite } from "@/lib/invites";
import { createTeam } from "@/lib/teams";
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
  await ensureTestDatabase();
  db = createPrismaClient(databaseUrl);
  await emptyDatabase(db);
}, 60_000);

afterAll(async () => {
  if (db) await emptyDatabase(db);
  await db?.$disconnect();
});

describe("internal chat", () => {
  it("keeps team rooms private and lets workspace members message each other", async () => {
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
    const team = await createTeam(db, owner, { name: "Engines" });
    const adaRooms = await listChat(db, owner);
    const teamRoom = adaRooms.rooms.find((room) => room.kind === "TEAM" && room.title === "Engines");

    expect(adaRooms.rooms.some((room) => room.kind === "WORKSPACE")).toBe(false);
    expect(teamRoom?.id).toBeTruthy();
    expect(team.id).toBeTruthy();

    const graceRooms = await listChat(db, grace);
    expect(graceRooms.rooms.some((room) => room.title === "Engines")).toBe(false);
    await expect(getChatRoom(db, grace, teamRoom?.id ?? "")).rejects.toMatchObject({ status: 404 });

    const direct = await openDirectChat(db, grace, { userId: owner.id });
    const hello = await postChatMessage(db, grace, direct.id, { body: "Hello Ada" });
    const seen = await getChatRoom(db, owner, direct.id);
    expect(seen.messages.map((message) => message.body)).toEqual(["Hello Ada"]);
    await expect(deleteChatMessage(db, owner, hello.message.id)).rejects.toMatchObject({ status: 403 });
    await deleteChatMessage(db, grace, hello.message.id);
    expect((await getChatRoom(db, owner, direct.id)).messages).toEqual([]);
    expect(
      (
        await syncChatRoom(db, owner, direct.id, {
          knownIds: [hello.message.id],
        })
      ).removed,
    ).toEqual([hello.message.id]);
    await expect(openDirectChat(db, owner, { userId: owner.id })).rejects.toMatchObject({ status: 400 });

    const charlesInvite = await createInvite(db, owner, { email: "charles@example.com" });
    const charlesToken = new URL(charlesInvite.url).pathname.split("/").pop() ?? "";
    const charlesAccount = await acceptInvite(db, { token: charlesToken, name: "Charles Babbage", password: "password123" }, null);
    const charles = {
      id: charlesAccount.user.id,
      name: charlesAccount.user.name,
      email: charlesAccount.user.email,
      role: "MEMBER" as const,
      workspaceId: charlesAccount.user.workspaceId ?? "",
      workspaceName: charlesAccount.user.workspaceName ?? "",
    };
    await expect(openGroupChat(db, grace, { name: "Homepage", memberIds: [owner.id] })).rejects.toMatchObject({ status: 400 });
    expect((await listChat(db, grace)).rooms.some((room) => room.kind === "GROUP")).toBe(false);
    await addChatMembers(db, owner, teamRoom?.id ?? "", { memberIds: [grace.id] });
    expect((await listChat(db, grace)).rooms.some((room) => room.id === teamRoom?.id)).toBe(true);
    await expect(addChatMembers(db, owner, teamRoom?.id ?? "", { memberIds: [grace.id] })).rejects.toMatchObject({ status: 400 });
    await expect(addChatMembers(db, charles, teamRoom?.id ?? "", { memberIds: [owner.id] })).rejects.toMatchObject({ status: 404 });

    const poll = await postChatMessage(db, grace, direct.id, {
      kind: "POLL",
      body: "Ship Friday?",
      options: ["Yes", "No"],
    });
    const yes = poll.message.poll?.options.find((option) => option.label === "Yes");
    const no = poll.message.poll?.options.find((option) => option.label === "No");
    await expect(voteChatPoll(db, charles, poll.message.poll?.id ?? "", { optionId: yes?.id ?? "" })).rejects.toMatchObject({ status: 404 });
    const voted = await voteChatPoll(db, owner, poll.message.poll?.id ?? "", { optionId: yes?.id ?? "" });
    expect(voted.message.poll?.options.find((option) => option.label === "Yes")?.votes).toBe(1);
    const changed = await voteChatPoll(db, owner, poll.message.poll?.id ?? "", { optionId: no?.id ?? "" });
    expect(changed.message.poll?.options.find((option) => option.label === "No")?.votes).toBe(1);
    expect(changed.message.poll?.options.find((option) => option.label === "Yes")?.votes).toBe(0);

    const snippet = await postChatMessage(db, owner, teamRoom?.id ?? "", {
      kind: "CODE",
      body: "const n = 1;",
      language: "JavaScript",
    });
    expect((await getChatRoom(db, owner, teamRoom?.id ?? "")).messages.at(-1)?.language).toBe("JavaScript");
    expect(snippet.message.kind).toBe("CODE");

    const image = await postChatImage(db, grace, direct.id, { filename: "shot.png", bytes: png });
    const opened = await openChatImage(db, owner, image.message.image?.id ?? "");
    expect(opened.bytes.equals(png)).toBe(true);
    await expect(openChatImage(db, charles, image.message.image?.id ?? "")).rejects.toMatchObject({ status: 404 });
    await expect(postChatImage(db, grace, direct.id, { filename: "note.txt", bytes: Buffer.from("hello") })).rejects.toMatchObject({ status: 400 });
    expect((await listChat(db, owner)).rooms.find((room) => room.id === direct.id)?.preview).toContain("Image");

    const saved = await updateOwnProfile(db, grace, {
      jobTitle: "Engineer",
      phone: "555-0100",
      extension: "204",
      managerId: owner.id,
      messageTone: "ding",
      presenceStatus: "active",
    });
    expect(saved.profile.manager?.name).toBe(owner.name);
    expect(saved.profile.role).toBe("Engineer");
    expect(saved.profile.presenceStatus).toBe("active");
    const visible = await getPersonProfile(db, owner, grace.id);
    expect(visible.profile.phone).toBe("555-0100");
    expect(visible.profile.extension).toBe("204");
    expect(visible.profile.email).toBe(grace.email);
    await expect(
      updateOwnProfile(db, grace, {
        jobTitle: "Engineer",
        phone: "555-0100",
        extension: "204",
        managerId: grace.id,
        messageTone: "ding",
        presenceStatus: "active",
      }),
    ).rejects.toMatchObject({ status: 400 });

    const avatar = await saveOwnAvatar(db, grace, { filename: "me.png", bytes: png });
    expect(avatar.profile.image).toContain("/api/people/");
    const picture = await openAvatar(db, owner, grace.id);
    expect(picture.bytes.equals(png)).toBe(true);
    await expect(saveOwnAvatar(db, grace, { filename: "note.txt", bytes: Buffer.from("hello") })).rejects.toMatchObject({ status: 400 });
  });
});
