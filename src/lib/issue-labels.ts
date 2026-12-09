const typeLabels: Record<string, string> = {
  TASK: "Task",
  BUG: "Bug",
  STORY: "Story",
  EPIC: "Epic",
  SUBTASK: "Subtask",
};

const priorityLabels: Record<string, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
};

export function typeLabel(type: string) {
  return typeLabels[type] ?? type;
}

export function priorityLabel(priority: string) {
  return priorityLabels[priority] ?? priority;
}
