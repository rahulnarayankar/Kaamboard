import { formatWhen, isOverdue } from "@/lib/format";

type IssueLike = {
  id: string;
  number: number;
  title: string;
  type: string;
  priority: string;
  points: number | null;
  dueAt: string | null;
  createdAt: string;
  statusChangedAt: string;
  status: { id: string; name: string; category: string };
  assignee: { id: string; name: string } | null;
};

export function toBoardCards(issues: IssueLike[]) {
  return issues.map((issue) => ({
    id: issue.id,
    number: issue.number,
    title: issue.title,
    type: issue.type,
    priority: issue.priority,
    points: issue.points,
    dueAt: issue.dueAt,
    when: `${issue.status.category === "TODO" ? "Created" : "Moved"} ${formatWhen(
      issue.status.category === "TODO" ? issue.createdAt : issue.statusChangedAt,
    )}`,
    overdue: isOverdue(issue.dueAt, issue.status.category),
    statusId: issue.status.id,
    assignee: issue.assignee,
  }));
}
