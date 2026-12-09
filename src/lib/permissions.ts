export type WorkspaceRole = "OWNER" | "MEMBER";
export type ProjectRole = "OWNER" | "MEMBER";

export type WorkspaceCapabilities = {
  invite: boolean;
  createPasswordReset: boolean;
  createProject: boolean;
  createTeam: boolean;
  viewWorkspace: boolean;
  useChat: boolean;
  viewPeople: boolean;
};

export type ProjectCapabilities = {
  read: boolean;
  editIssues: boolean;
  manageMembers: boolean;
  readMessages: boolean;
  postMessages: boolean;
  manageWorkflow: boolean;
};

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

export function canViewPeople(workspaceRole: WorkspaceRole | null) {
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

/** Single capability set for a workspace role — prefer this over ad-hoc can* checks at call sites. */
export function workspaceCapabilities(role: WorkspaceRole): WorkspaceCapabilities {
  return {
    invite: canInvite(role),
    createPasswordReset: canCreatePasswordReset(role),
    createProject: canCreateProject(role),
    createTeam: canCreateTeam(role),
    viewWorkspace: canViewWorkspace(role),
    useChat: canUseChat(role),
    viewPeople: canViewPeople(role),
  };
}

/** Single capability set for a project role. */
export function projectCapabilities(role: ProjectRole): ProjectCapabilities {
  return {
    read: canReadProject(role),
    editIssues: canEditIssues(role),
    manageMembers: canManageProjectMembers(role),
    readMessages: canReadMessages(role),
    postMessages: canPostMessages(role),
    manageWorkflow: canManageProjectMembers(role),
  };
}
