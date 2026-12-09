import { describe, expect, it } from "vitest";
import {
  canCreatePasswordReset,
  canCreateProject,
  canCreateTeam,
  canEditIssues,
  canInvite,
  canPostMessages,
  canReadMessages,
  canManageProjectMembers,
  canReadProject,
  canUseChat,
  canUseOneTimeLink,
  canViewPeople,
  projectCapabilities,
  workspaceCapabilities,
} from "@/lib/permissions";

const now = new Date("2026-12-07T12:00:00Z");
const later = new Date("2026-12-08T12:00:00Z");
const earlier = new Date("2026-12-06T12:00:00Z");

describe("permission table", () => {
  it("lets only the workspace owner invite people", () => {
    expect(canInvite("OWNER")).toBe(true);
    expect(canInvite("MEMBER")).toBe(false);
    expect(canInvite(null)).toBe(false);
  });

  it("lets only the workspace owner create a password reset link", () => {
    expect(canCreatePasswordReset("OWNER")).toBe(true);
    expect(canCreatePasswordReset("MEMBER")).toBe(false);
    expect(canCreatePasswordReset(null)).toBe(false);
  });

  it("lets only the workspace owner create a project", () => {
    expect(canCreateProject("OWNER")).toBe(true);
    expect(canCreateProject("MEMBER")).toBe(false);
    expect(canCreateProject(null)).toBe(false);
  });

  it("lets workspace owners and members use chat", () => {
    expect(canUseChat("OWNER")).toBe(true);
    expect(canUseChat("MEMBER")).toBe(true);
    expect(canUseChat(null)).toBe(false);
  });

  it("lets workspace owners and members create a team", () => {
    expect(canCreateTeam("OWNER")).toBe(true);
    expect(canCreateTeam("MEMBER")).toBe(true);
    expect(canCreateTeam(null)).toBe(false);
  });

  it("lets a project owner manage members, including a workspace owner only on their own projects", () => {
    expect(canManageProjectMembers("OWNER")).toBe(true);
    expect(canManageProjectMembers("MEMBER")).toBe(false);
    expect(canManageProjectMembers(null)).toBe(false);
  });

  it("lets project owners and members work on issues, and keeps everyone else out", () => {
    expect(canEditIssues("OWNER")).toBe(true);
    expect(canEditIssues("MEMBER")).toBe(true);
    expect(canEditIssues(null)).toBe(false);
    expect(canReadProject("OWNER")).toBe(true);
    expect(canReadProject("MEMBER")).toBe(true);
    expect(canReadProject(null)).toBe(false);
    expect(canReadMessages("OWNER")).toBe(true);
    expect(canReadMessages("MEMBER")).toBe(true);
    expect(canReadMessages(null)).toBe(false);
    expect(canPostMessages("OWNER")).toBe(true);
    expect(canPostMessages("MEMBER")).toBe(true);
    expect(canPostMessages(null)).toBe(false);
  });

  it("rejects a one-time link after it is used or expires", () => {
    expect(canUseOneTimeLink({ usedAt: null, expiresAt: later }, now)).toBe(true);
    expect(canUseOneTimeLink({ usedAt: now, expiresAt: later }, now)).toBe(false);
    expect(canUseOneTimeLink({ usedAt: null, expiresAt: earlier }, now)).toBe(false);
  });

  it("lets workspace members view people profiles", () => {
    expect(canViewPeople("OWNER")).toBe(true);
    expect(canViewPeople("MEMBER")).toBe(true);
    expect(canViewPeople(null)).toBe(false);
  });

  it("exposes matching capability objects for workspace and project roles", () => {
    expect(workspaceCapabilities("OWNER").invite).toBe(canInvite("OWNER"));
    expect(workspaceCapabilities("MEMBER").createProject).toBe(canCreateProject("MEMBER"));
    expect(projectCapabilities("OWNER").manageMembers).toBe(canManageProjectMembers("OWNER"));
    expect(projectCapabilities("MEMBER").editIssues).toBe(canEditIssues("MEMBER"));
  });
});
