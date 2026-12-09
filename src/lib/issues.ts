import type { PrismaClient } from "@/generated/prisma/client";
import { recordActivity, recordDifferences, wordLabel } from "@/lib/activity";
import type { requireCurrentUser } from "@/lib/auth";
import { AuthError } from "@/lib/errors";
import { notifyMentions } from "@/lib/notifications";
import { canEditIssues, canReadProject, type ProjectRole } from "@/lib/permissions";
import {
  contentDisposition,
  maxUploadBytes,
  readStoredFile,
  removeStoredFile,
  safeImageType,
  saveStoredFile,
} from "@/lib/storage";
import type { CommentInput, CreateIssueInput, MoveIssueInput, UpdateIssueInput } from "@/lib/validation";

type Actor = Awaited<ReturnType<typeof requireCurrentUser>>;

const personSelect = { select: { id: true, name: true, email: true } } as const;

function dueDate(value: string | null | undefined) {
  if (value === undefined) {
    return undefined;
  }

  if (value === null) {
    return null;
  }

  return new Date(`${value}T00:00:00.000Z`);
}

function dateOnly(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : null;
}

const detailInclude = {
  status: { select: { name: true } },
  assignee: { select: { name: true } },
  sprint: { select: { name: true } },
  parent: { select: { number: true, title: true } },
} as const;

function described(issue: {
  title: string;
  description: string;
  type: string;
  priority: string;
  points: number | null;
  dueAt: Date | null;
  status: { name: string };
  assignee: { name: string } | null;
  sprint: { name: string } | null;
  parent: { number: number; title: string } | null;
}) {
  return {
    Title: issue.title,
    Description: issue.description,
    Type: wordLabel(issue.type),
    Priority: wordLabel(issue.priority),
    "Story points": issue.points == null ? "None" : String(issue.points),
    Status: issue.status.name,
    Assignee: issue.assignee?.name ?? "Unassigned",
    "Due date": dateOnly(issue.dueAt) ?? "None",
    Sprint: issue.sprint?.name ?? "None",
    Parent: issue.parent ? `${issue.parent.number} ${issue.parent.title}` : "None",
  };
}

function canEstimate(type: string) {
  return type === "TASK" || type === "BUG" || type === "STORY";
}

async function placeIssue(
  db: PrismaClient,
  projectId: string,
  issueId: string | null,
  type: string,
  parentId: string | null,
) {
  if (type === "EPIC") {
    return { parentId: null as string | null, sprintId: undefined as string | null | undefined };
  }

  if (type === "SUBTASK") {
    if (!parentId) {
      throw new AuthError("A subtask needs a story, task, or bug.", 400);
    }

    const parent = await db.issue.findFirst({ where: { id: parentId, projectId } });

    if (
      !parent ||
      parent.id === issueId ||
      (parent.type !== "TASK" && parent.type !== "BUG" && parent.type !== "STORY")
    ) {
      throw new AuthError("A subtask sits under a story, task, or bug.", 400);
    }

    return { parentId: parent.id, sprintId: parent.sprintId };
  }

  if (!parentId) {
    return { parentId: null as string | null, sprintId: undefined as string | null | undefined };
  }

  const epic = await db.issue.findFirst({ where: { id: parentId, projectId, type: "EPIC" } });

  if (!epic || epic.id === issueId) {
    throw new AuthError("Choose an epic from this project.", 400);
  }

  return { parentId: epic.id, sprintId: undefined as string | null | undefined };
}

async function projectAccess(db: PrismaClient, actor: Actor, projectId: string) {
  const project = await db.project.findFirst({
    where: {
      id: projectId,
      workspaceId: actor.workspaceId,
      members: { some: { userId: actor.id } },
    },
    include: {
      team: { select: { name: true } },
      members: {
        include: { user: personSelect },
        orderBy: { user: { name: "asc" } },
      },
      statuses: { orderBy: { position: "asc" } },
    },
  });
  const role = project?.members.find((member) => member.userId === actor.id)?.role ?? null;

  if (!project || !canReadProject(role)) {
    throw new AuthError("That project was not found.", 404);
  }

  return { project, role: role as ProjectRole };
}

async function visibleIssue(db: PrismaClient, actor: Actor, issueId: string) {
  const issue = await db.issue.findFirst({
    where: {
      id: issueId,
      project: { workspaceId: actor.workspaceId, members: { some: { userId: actor.id } } },
    },
    include: {
      project: { include: { members: { where: { userId: actor.id }, select: { role: true } } } },
      attachments: true,
    },
  });
  const role = issue?.project.members[0]?.role ?? null;

  if (!issue || !canReadProject(role)) {
    throw new AuthError("That issue was not found.", 404);
  }

  return { issue, role: role as ProjectRole };
}

async function assertMember(db: PrismaClient, projectId: string, userId: string | null | undefined) {
  if (!userId) {
    return;
  }

  const member = await db.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
  });

  if (!member) {
    throw new AuthError("The assignee must be a member of this project.", 400);
  }
}

function requireEditor(role: ProjectRole) {
  if (!canEditIssues(role)) {
    throw new AuthError("You cannot change issues in this project.", 403);
  }
}

export async function listIssues(db: PrismaClient, actor: Actor, projectId: string) {
  const { project, role } = await projectAccess(db, actor, projectId);
  const issues = await db.issue.findMany({
    where: { projectId },
    include: {
      status: true,
      assignee: personSelect,
      reporter: personSelect,
      sprint: { select: { id: true, name: true, state: true } },
      parent: { select: { id: true, number: true, title: true } },
    },
    orderBy: [{ status: { position: "asc" } }, { position: "asc" }, { number: "asc" }],
  });

  return {
    project: {
      id: project.id,
      name: project.name,
      key: project.key,
      figmaUrl: project.figmaUrl,
      teamName: project.team?.name ?? null,
    },
    role,
    statuses: project.statuses.map((status) => ({
      id: status.id,
      name: status.name,
      category: status.category,
    })),
    members: project.members.map((member) => ({
      id: member.user.id,
      name: member.user.name,
      email: member.user.email,
    })),
    issues: issues.map((issue) => ({
      id: issue.id,
      number: issue.number,
      title: issue.title,
      type: issue.type,
      priority: issue.priority,
      points: issue.points,
      dueAt: dateOnly(issue.dueAt),
      createdAt: issue.createdAt.toISOString(),
      statusChangedAt: issue.statusChangedAt.toISOString(),
      status: { id: issue.status.id, name: issue.status.name, category: issue.status.category },
      assignee: issue.assignee ? { id: issue.assignee.id, name: issue.assignee.name } : null,
      sprint: issue.sprint ? { id: issue.sprint.id, name: issue.sprint.name, state: issue.sprint.state } : null,
      parent: issue.parent ? { id: issue.parent.id, number: issue.parent.number, title: issue.parent.title } : null,
    })),
  };
}

export async function createIssue(db: PrismaClient, actor: Actor, projectId: string, input: CreateIssueInput) {
  const { role } = await projectAccess(db, actor, projectId);
  requireEditor(role);
  await assertMember(db, projectId, input.assigneeId);
  const type = input.type ?? "TASK";
  const placed = await placeIssue(db, projectId, null, type, input.parentId ?? null);

  if (input.points != null && !canEstimate(type)) {
    throw new AuthError("Story points belong on a story, task, or bug.", 400);
  }

  const points = input.points ?? null;

  return db.$transaction(async (tx) => {
    const numbered = await tx.project.update({
      where: { id: projectId },
      data: { issueSeq: { increment: 1 } },
      select: { issueSeq: true },
    });
    const status = await tx.status.findFirst({
      where: { projectId, category: "TODO" },
      orderBy: { position: "asc" },
    });

    if (!status) {
      throw new AuthError("This project has no To do status.", 500);
    }

    const last = await tx.issue.aggregate({
      where: { statusId: status.id },
      _max: { position: true },
    });
    const issue = await tx.issue.create({
      data: {
        projectId,
        number: numbered.issueSeq,
        title: input.title,
        description: input.description ?? "",
        type,
        priority: input.priority ?? "MEDIUM",
        points,
        dueAt: dueDate(input.dueAt) ?? null,
        parentId: placed.parentId,
        ...(placed.sprintId !== undefined ? { sprintId: placed.sprintId } : {}),
        position: (last._max.position ?? -1) + 1,
        statusId: status.id,
        reporterId: actor.id,
        assigneeId: input.assigneeId ?? null,
      },
      include: { status: true },
    });
    await tx.activity.create({
      data: { issueId: issue.id, actorId: actor.id, field: "Issue", oldValue: "", newValue: issue.title },
    });

    return {
      id: issue.id,
      number: issue.number,
      title: issue.title,
      status: { id: issue.status.id, name: issue.status.name },
    };
  });
}

export async function getIssue(db: PrismaClient, actor: Actor, projectId: string, number: number) {
  const { project, role } = await projectAccess(db, actor, projectId);
  const issue = await db.issue.findUnique({
    where: { projectId_number: { projectId, number } },
    include: {
      status: true,
      assignee: personSelect,
      reporter: personSelect,
      comments: { include: { author: personSelect }, orderBy: { createdAt: "asc" } },
      attachments: { orderBy: { createdAt: "asc" } },
      activities: { include: { actor: personSelect }, orderBy: { createdAt: "desc" }, take: 50 },
      parent: { select: { id: true, number: true, title: true } },
      children: {
        select: {
          id: true,
          number: true,
          title: true,
          type: true,
          points: true,
          status: { select: { name: true } },
        },
        orderBy: { number: "asc" },
      },
    },
  });
  const epics = issue
    ? await db.issue.findMany({
        where: { projectId, type: "EPIC", NOT: { id: issue.id } },
        select: { id: true, number: true, title: true },
        orderBy: { number: "asc" },
      })
    : [];

  if (!issue) {
    throw new AuthError("That issue was not found.", 404);
  }

  return {
    project: {
      id: project.id,
      name: project.name,
      key: project.key,
      figmaUrl: project.figmaUrl,
      teamName: project.team?.name ?? null,
    },
    role,
    statuses: project.statuses.map((status) => ({
      id: status.id,
      name: status.name,
      category: status.category,
    })),
    members: project.members.map((member) => ({ id: member.user.id, name: member.user.name })),
    epics,
    issue: {
      id: issue.id,
      number: issue.number,
      title: issue.title,
      description: issue.description,
      type: issue.type,
      priority: issue.priority,
      points: issue.points,
      dueAt: dateOnly(issue.dueAt),
      statusId: issue.statusId,
      status: { id: issue.status.id, name: issue.status.name, category: issue.status.category },
      assigneeId: issue.assigneeId,
      parentId: issue.parentId,
      parent: issue.parent ? { id: issue.parent.id, number: issue.parent.number, title: issue.parent.title } : null,
      assignee: issue.assignee ? { id: issue.assignee.id, name: issue.assignee.name } : null,
      reporter: { id: issue.reporter.id, name: issue.reporter.name },
      children: issue.children.map((child) => ({
        id: child.id,
        number: child.number,
        title: child.title,
        type: child.type,
        points: child.points,
        status: child.status.name,
      })),
      comments: issue.comments.map((comment) => ({
        id: comment.id,
        body: comment.body,
        createdAt: comment.createdAt.toISOString(),
        author: { id: comment.author.id, name: comment.author.name },
      })),
      attachments: issue.attachments.map((file) => ({
        id: file.id,
        filename: file.filename,
        size: file.size,
        contentType: file.contentType,
      })),
      activities: issue.activities.map((entry) => ({
        id: entry.id,
        field: entry.field,
        oldValue: entry.oldValue,
        newValue: entry.newValue,
        createdAt: entry.createdAt.toISOString(),
        actor: { id: entry.actor.id, name: entry.actor.name },
      })),
    },
  };
}

export async function getIssueById(db: PrismaClient, actor: Actor, issueId: string) {
  const { issue } = await visibleIssue(db, actor, issueId);
  return getIssue(db, actor, issue.projectId, issue.number);
}

export async function updateIssue(db: PrismaClient, actor: Actor, issueId: string, input: UpdateIssueInput) {
  const { issue, role } = await visibleIssue(db, actor, issueId);
  requireEditor(role);
  await assertMember(db, issue.projectId, input.assigneeId);

  let statusId = input.statusId;
  let position = issue.position;

  if (statusId && statusId !== issue.statusId) {
    const status = await db.status.findFirst({ where: { id: statusId, projectId: issue.projectId } });

    if (!status) {
      throw new AuthError("Choose a status from this project.", 400);
    }

    const last = await db.issue.aggregate({
      where: { statusId },
      _max: { position: true },
    });
    position = (last._max.position ?? -1) + 1;
  } else {
    statusId = undefined;
  }

  const nextType = input.type ?? issue.type;

  if (issue.type === "EPIC" && input.parentId) {
    throw new AuthError("An epic does not sit under another issue.", 400);
  }

  if (nextType === "SUBTASK" && input.sprintId !== undefined) {
    throw new AuthError("A subtask stays in its parent's sprint.", 400);
  }

  if (input.type && input.type !== issue.type) {
    const subtasks = await db.issue.count({ where: { parentId: issue.id, type: "SUBTASK" } });

    if (subtasks > 0 && (input.type === "EPIC" || input.type === "SUBTASK")) {
      throw new AuthError("Delete the subtasks first.", 400);
    }

    if (issue.type === "EPIC" && input.type !== "EPIC") {
      const children = await db.issue.count({ where: { parentId: issue.id } });

      if (children > 0) {
        throw new AuthError("Move the issues under this epic first.", 400);
      }
    }
  }

  const placed =
    input.type !== undefined || input.parentId !== undefined
      ? await placeIssue(
          db,
          issue.projectId,
          issue.id,
          nextType,
          input.parentId === undefined ? issue.parentId : input.parentId,
        )
      : null;
  let points: number | null | undefined = input.points;

  if (!canEstimate(nextType)) {
    if (input.points != null && input.type === undefined) {
      throw new AuthError("Story points belong on a story, task, or bug.", 400);
    }

    points = input.type === undefined ? undefined : null;
  }

  const sprintId = placed?.sprintId !== undefined ? placed.sprintId : input.sprintId;

  if (sprintId) {
    const sprint = await db.sprint.findFirst({ where: { id: sprintId, projectId: issue.projectId } });

    if (!sprint || sprint.state === "COMPLETED") {
      throw new AuthError("Choose an open sprint.", 400);
    }
  }

  const before = await db.issue.findUniqueOrThrow({ where: { id: issue.id }, include: detailInclude });
  const saved = await db.issue.update({
    where: { id: issue.id },
    data: {
      title: input.title,
      description: input.description,
      type: input.type,
      priority: input.priority,
      points,
      statusId,
      position,
      ...(statusId ? { statusChangedAt: new Date() } : {}),
      assigneeId: input.assigneeId,
      dueAt: dueDate(input.dueAt),
      parentId: placed ? placed.parentId : undefined,
      sprintId,
    },
    include: { status: true, assignee: { select: { name: true } }, sprint: { select: { name: true } }, parent: { select: { number: true, title: true } } },
  });
  await recordDifferences(db, actor.id, issue.id, described(before), described(saved));

  if (input.sprintId !== undefined && saved.type !== "SUBTASK") {
    const children = (
      await db.issue.findMany({
        where: { parentId: saved.id, type: "SUBTASK" },
        select: { id: true, sprintId: true, sprint: { select: { name: true } } },
      })
    ).filter((child) => child.sprintId !== saved.sprintId);

    if (children.length > 0) {
      await db.issue.updateMany({
        where: { id: { in: children.map((child) => child.id) } },
        data: { sprintId: saved.sprintId },
      });
      await db.activity.createMany({
        data: children.map((child) => ({
          issueId: child.id,
          actorId: actor.id,
          field: "Sprint",
          oldValue: child.sprint?.name ?? "None",
          newValue: saved.sprint?.name ?? "None",
        })),
      });
    }
  }

  return {
    id: saved.id,
    number: saved.number,
    title: saved.title,
    status: { id: saved.status.id, name: saved.status.name, category: saved.status.category },
  };
}

export async function moveIssue(db: PrismaClient, actor: Actor, issueId: string, input: MoveIssueInput) {
  const { issue, role } = await visibleIssue(db, actor, issueId);
  requireEditor(role);
  const status = await db.status.findFirst({ where: { id: input.statusId, projectId: issue.projectId } });

  if (!status) {
    throw new AuthError("Choose a status from this project.", 400);
  }

  const previousStatus = await db.status.findUnique({ where: { id: issue.statusId }, select: { name: true } });
  const position = await db.$transaction(async (tx) => {
    const target = await tx.issue.findMany({
      where: { projectId: issue.projectId, statusId: status.id, NOT: { id: issue.id } },
      orderBy: [{ position: "asc" }, { number: "asc" }],
      select: { id: true },
    });
    const index = Math.min(input.index, target.length);
    target.splice(index, 0, { id: issue.id });
    const statusChanged = issue.statusId !== status.id;

    for (const [place, row] of target.entries()) {
      await tx.issue.update({
        where: { id: row.id },
        data: {
          position: place,
          ...(row.id === issue.id
            ? { statusId: status.id, ...(statusChanged ? { statusChangedAt: new Date() } : {}) }
            : {}),
        },
      });
    }

    if (statusChanged) {
      const source = await tx.issue.findMany({
        where: { projectId: issue.projectId, statusId: issue.statusId },
        orderBy: [{ position: "asc" }, { number: "asc" }],
        select: { id: true },
      });

      for (const [place, row] of source.entries()) {
        await tx.issue.update({ where: { id: row.id }, data: { position: place } });
      }
    }

    return index;
  });

  if (issue.statusId !== status.id) {
    await recordActivity(db, {
      issueId: issue.id,
      actorId: actor.id,
      field: "Status",
      oldValue: previousStatus?.name ?? "",
      newValue: status.name,
    });
  }

  return { id: issue.id, statusId: status.id, position };
}

export async function deleteIssue(db: PrismaClient, actor: Actor, issueId: string) {
  const { issue, role } = await visibleIssue(db, actor, issueId);
  requireEditor(role);
  const subtasks = await db.issue.findMany({
    where: { parentId: issue.id, type: "SUBTASK" },
    include: { attachments: true },
  });
  const keys = [...issue.attachments, ...subtasks.flatMap((child) => child.attachments)].map((file) => file.storageKey);
  await db.$transaction(async (tx) => {
    if (subtasks.length > 0) {
      await tx.issue.deleteMany({ where: { id: { in: subtasks.map((child) => child.id) } } });
    }

    await tx.issue.delete({ where: { id: issue.id } });
  });
  await Promise.all(keys.map((key) => removeStoredFile(key)));
}

export async function addComment(db: PrismaClient, actor: Actor, issueId: string, input: CommentInput) {
  const { issue, role } = await visibleIssue(db, actor, issueId);
  requireEditor(role);
  const comment = await db.comment.create({
    data: { issueId: issue.id, authorId: actor.id, body: input.body },
    include: { author: personSelect },
  });
  await recordActivity(db, {
    issueId: issue.id,
    actorId: actor.id,
    field: "Comment",
    oldValue: "",
    newValue: comment.body,
  });
  await notifyMentions(
    db,
    actor,
    {
      id: issue.id,
      number: issue.number,
      title: issue.title,
      projectId: issue.projectId,
      projectKey: issue.project.key,
    },
    comment.body,
  );

  return {
    id: comment.id,
    body: comment.body,
    createdAt: comment.createdAt.toISOString(),
    author: { id: comment.author.id, name: comment.author.name },
  };
}

export async function addAttachment(
  db: PrismaClient,
  actor: Actor,
  issueId: string,
  file: { filename: string; bytes: Buffer; contentType: string },
) {
  const { issue, role } = await visibleIssue(db, actor, issueId);
  requireEditor(role);

  if (file.bytes.length === 0) {
    throw new AuthError("Choose a file.", 400);
  }

  if (file.bytes.length > maxUploadBytes()) {
    throw new AuthError("That file is larger than the upload limit.", 400);
  }

  const sniffed = safeImageType(file.bytes);
  const storageKey = await saveStoredFile(file.bytes);

  try {
    const saved = await db.attachment.create({
      data: {
        issueId: issue.id,
        uploadedById: actor.id,
        filename: file.filename.slice(0, 200) || "upload",
        contentType: sniffed ?? (file.contentType || "application/octet-stream"),
        size: file.bytes.length,
        storageKey,
      },
      select: { id: true, filename: true, size: true, contentType: true },
    });
    await recordActivity(db, {
      issueId: issue.id,
      actorId: actor.id,
      field: "File",
      oldValue: "",
      newValue: saved.filename,
    });
    return saved;
  } catch (error) {
    await removeStoredFile(storageKey);
    throw error;
  }
}

export async function openAttachment(db: PrismaClient, actor: Actor, attachmentId: string) {
  const file = await db.attachment.findFirst({
    where: {
      id: attachmentId,
      issue: { project: { workspaceId: actor.workspaceId, members: { some: { userId: actor.id } } } },
    },
    include: {
      issue: { include: { project: { include: { members: { where: { userId: actor.id }, select: { role: true } } } } } },
    },
  });
  const role = file?.issue.project.members[0]?.role ?? null;

  if (!file || !canReadProject(role)) {
    throw new AuthError("That file was not found.", 404);
  }

  const bytes = await readStoredFile(file.storageKey);
  const imageType = safeImageType(bytes);

  return {
    bytes,
    headers: {
      "Content-Type": imageType ?? "application/octet-stream",
      "Content-Disposition": contentDisposition(file.filename, imageType !== null),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  };
}
