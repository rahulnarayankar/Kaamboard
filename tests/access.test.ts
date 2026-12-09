import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/auth";
import {
  projectCapabilities,
  workspaceCapabilities,
} from "@/lib/permissions";

describe("safeNextPath", () => {
  it("keeps same-origin relative paths", () => {
    expect(safeNextPath("/projects/abc/board")).toBe("/projects/abc/board");
    expect(safeNextPath("/dashboard?tasks=mine")).toBe("/dashboard?tasks=mine");
  });

  it("rejects open redirects and auth loops", () => {
    expect(safeNextPath("https://evil.example")).toBe("/dashboard");
    expect(safeNextPath("//evil.example")).toBe("/dashboard");
    expect(safeNextPath("/login")).toBe("/dashboard");
    expect(safeNextPath("/login?next=/x")).toBe("/dashboard");
    expect(safeNextPath("/register")).toBe("/dashboard");
    expect(safeNextPath(null)).toBe("/dashboard");
  });
});

describe("capability sets", () => {
  it("gives workspace owners invite and project creation", () => {
    expect(workspaceCapabilities("OWNER")).toMatchObject({
      invite: true,
      createProject: true,
      createTeam: true,
      viewWorkspace: true,
      useChat: true,
      viewPeople: true,
    });
    expect(workspaceCapabilities("MEMBER")).toMatchObject({
      invite: false,
      createProject: false,
      createTeam: true,
      viewWorkspace: true,
      viewPeople: true,
    });
  });

  it("gives project owners member and workflow management", () => {
    expect(projectCapabilities("OWNER")).toMatchObject({
      read: true,
      editIssues: true,
      manageMembers: true,
      manageWorkflow: true,
      postMessages: true,
    });
    expect(projectCapabilities("MEMBER")).toMatchObject({
      read: true,
      editIssues: true,
      manageMembers: false,
      manageWorkflow: false,
      postMessages: true,
    });
  });
});
