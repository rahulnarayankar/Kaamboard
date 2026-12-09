export type WorkspaceRole = "OWNER" | "MEMBER";
export type ProjectRole = "OWNER" | "MEMBER";

export function canRegister(userCount: number) {
  return userCount === 0;
}

export function canInvite(workspaceRole: WorkspaceRole | null) {
  return workspaceRole === "OWNER";
}

export function canCreatePasswordReset(workspaceRole: WorkspaceRole | null) {
  return workspaceRole === "OWNER";
}

export function canCreateProject(workspaceRole: WorkspaceRole | null) {
  return workspaceRole === "OWNER";
}

export function canCreateTeam(workspaceRole: WorkspaceRole | null) {
  return workspaceRole === "OWNER" || workspaceRole === "MEMBER";
}

export function canViewWorkspace(workspaceRole: WorkspaceRole | null) {
  return workspaceRole === "OWNER" || workspaceRole === "MEMBER";
}

export function canUseChat(workspaceRole: WorkspaceRole | null) {
  return canViewWorkspace(workspaceRole);
}

// A workspace owner can manage a project only when they are that project's owner.
export function canManageProjectMembers(projectRole: ProjectRole | null) {
  return projectRole === "OWNER";
}

export function canReadProject(projectRole: ProjectRole | null) {
  return projectRole === "OWNER" || projectRole === "MEMBER";
}

export function canEditIssues(projectRole: ProjectRole | null) {
  return projectRole === "OWNER" || projectRole === "MEMBER";
}

export function canReadMessages(projectRole: ProjectRole | null) {
  return canReadProject(projectRole);
}

export function canPostMessages(projectRole: ProjectRole | null) {
  return canEditIssues(projectRole);
}

export function canUseOneTimeLink(
  link: { usedAt: Date | null; expiresAt: Date },
  now: Date,
) {
  return link.usedAt === null && link.expiresAt.getTime() > now.getTime();
}
