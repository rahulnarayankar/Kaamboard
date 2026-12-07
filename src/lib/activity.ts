import type { PrismaClient } from "@/generated/prisma/client";

type Change = { field: string; oldValue: string; newValue: string };

export function activitySentence(field: string, oldValue: string, newValue: string) {
  if (field === "Issue") {
    return "created this issue";
  }

  if (field === "Comment") {
    return "added a comment";
  }

  if (field === "File") {
    return `added the file ${newValue}`;
  }

  if (!oldValue) {
    return `set ${field} to ${newValue}`;
  }

  return `changed ${field} from ${oldValue} to ${newValue}`;
}

export async function recordActivity(
  db: PrismaClient,
  input: { issueId: string; actorId: string; field: string; oldValue: string; newValue: string },
) {
  if (input.oldValue === input.newValue) {
    return;
  }

  await db.activity.create({ data: input });
}

export async function recordDifferences(
  db: PrismaClient,
  actorId: string,
  issueId: string,
  before: Record<string, string>,
  after: Record<string, string>,
) {
  const rows: Array<Change & { issueId: string; actorId: string }> = [];

  for (const field of Object.keys(after)) {
    if (before[field] === after[field]) {
      continue;
    }

    rows.push({
      issueId,
      actorId,
      field,
      oldValue: before[field] ?? "",
      newValue: after[field] ?? "",
    });
  }

  if (rows.length > 0) {
    await db.activity.createMany({ data: rows });
  }
}

export function wordLabel(value: string) {
  const lower = value.toLowerCase().replaceAll("_", " ");
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}
