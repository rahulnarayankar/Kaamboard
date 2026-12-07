import { z } from "zod";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(200, "Email is too long.")
  .pipe(z.email("Enter a valid email."));

export const registerSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80, "Name is too long."),
  email,
  password: z
    .string()
    .min(8, "Use at least 8 characters.")
    .max(200, "Password is too long."),
  workspaceName: z
    .string()
    .trim()
    .min(1, "Enter a workspace name.")
    .max(80, "Workspace name is too long."),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(200, "Password is too long."),
});

const password = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(200, "Password is too long.");

const personName = z.string().trim().min(1, "Enter your name.").max(80, "Name is too long.");

export const inviteSchema = z.object({ email });

export const acceptInviteSchema = z.object({
  token: z.string().trim().min(20, "This invite link is not valid.").max(200),
  name: personName.optional(),
  password: password.optional(),
});

export const passwordResetSchema = z.object({
  userId: z.string().trim().min(1, "Choose a person."),
});

export const completeResetSchema = z.object({
  token: z.string().trim().min(20, "This reset link is not valid.").max(200),
  password,
});

const projectKey = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z][A-Z0-9]{1,9}$/, "Use 2–10 letters or numbers, starting with a letter.");

export const createProjectSchema = z.object({
  name: z.string().trim().min(1, "Enter a project name.").max(80, "Project name is too long."),
  key: projectKey,
  description: z.string().trim().max(500, "Description is too long.").optional(),
});

export const updateProjectSchema = z
  .object({
    name: z.string().trim().min(1, "Enter a project name.").max(80, "Project name is too long.").optional(),
    description: z.string().trim().max(500, "Description is too long.").optional(),
    archived: z.boolean().optional(),
  })
  .refine((value) => value.name !== undefined || value.description !== undefined || value.archived !== undefined, {
    message: "Nothing to update.",
  });

export const projectMemberSchema = z.object({
  userId: z.string().trim().min(1, "Choose a person."),
  role: z.enum(["OWNER", "MEMBER"]),
});

export const removeProjectMemberSchema = z.object({
  userId: z.string().trim().min(1, "Choose a person."),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type InviteInput = z.infer<typeof inviteSchema>;
export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;
export type PasswordResetInput = z.infer<typeof passwordResetSchema>;
export type CompleteResetInput = z.infer<typeof completeResetSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type ProjectMemberInput = z.infer<typeof projectMemberSchema>;

const issueTitle = z.string().trim().min(1, "Enter a title.").max(200, "Title is too long.");
const issueDescription = z.string().trim().max(10000, "Description is too long.");
const issueType = z.enum(["TASK", "BUG", "STORY", "EPIC"]);
const issuePriority = z.enum(["LOW", "MEDIUM", "HIGH"]);
const dueDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date.");

export const createIssueSchema = z.object({
  title: issueTitle,
  description: issueDescription.optional(),
  type: issueType.optional(),
  priority: issuePriority.optional(),
  assigneeId: z.string().trim().min(1).nullable().optional(),
  dueAt: dueDate.nullable().optional(),
});

export const updateIssueSchema = z
  .object({
    title: issueTitle.optional(),
    description: issueDescription.optional(),
    type: issueType.optional(),
    priority: issuePriority.optional(),
    statusId: z.string().trim().min(1, "Choose a status.").optional(),
    assigneeId: z.string().trim().min(1).nullable().optional(),
    dueAt: dueDate.nullable().optional(),
    sprintId: z.string().trim().min(1).nullable().optional(),
    parentId: z.string().trim().min(1).nullable().optional(),
  })
  .refine((value) => Object.values(value).some((item) => item !== undefined), {
    message: "Nothing to update.",
  });

export const commentSchema = z.object({
  body: z.string().trim().min(1, "Write a comment.").max(5000, "Comment is too long."),
});

export const searchSchema = z.object({
  q: z.string().trim().min(2, "Enter at least 2 characters.").max(200, "Search is too long."),
});

export const moveIssueSchema = z.object({
  statusId: z.string().trim().min(1, "Choose a status."),
  index: z.number().int().nonnegative("Choose a place in the column."),
});

export type CreateIssueInput = z.infer<typeof createIssueSchema>;
export type UpdateIssueInput = z.infer<typeof updateIssueSchema>;
export type CommentInput = z.infer<typeof commentSchema>;
export type MoveIssueInput = z.infer<typeof moveIssueSchema>;

export const createSprintSchema = z
  .object({
    name: z.string().trim().min(1, "Enter a sprint name.").max(80, "Sprint name is too long."),
    goal: z.string().trim().max(500, "Goal is too long.").optional(),
    startsOn: dueDate,
    endsOn: dueDate,
  })
  .refine((value) => value.endsOn >= value.startsOn, {
    message: "The end date must be on or after the start date.",
    path: ["endsOn"],
  });

export const completeSprintSchema = z.object({
  destination: z.string().trim().min(1, "Choose where unfinished issues go."),
});

export type CreateSprintInput = z.infer<typeof createSprintSchema>;
export type CompleteSprintInput = z.infer<typeof completeSprintSchema>;

export const createMessageSchema = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(200, "Title is too long."),
  body: z.string().trim().max(10000, "Message is too long.").optional(),
});

export const messageCommentSchema = z.object({
  body: z.string().trim().min(1, "Write a comment.").max(5000, "Comment is too long."),
});

export type CreateMessageInput = z.infer<typeof createMessageSchema>;
export type MessageCommentInput = z.infer<typeof messageCommentSchema>;
