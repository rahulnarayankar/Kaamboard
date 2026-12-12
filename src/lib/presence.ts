export const presenceStatuses = ["active", "inactive", "away"] as const;

export type PresenceStatus = (typeof presenceStatuses)[number];

export const presenceChoices = [
  { id: "active" as const, label: "Active", detail: "Available to chat" },
  { id: "inactive" as const, label: "Inactive", detail: "Not available right now" },
  { id: "away" as const, label: "Away from desk", detail: "Stepped away temporarily" },
];

export function normalizePresence(value: string | null | undefined): PresenceStatus {
  if (value === "inactive" || value === "away" || value === "active") {
    return value;
  }

  return "active";
}

export function presenceLabel(status: PresenceStatus) {
  return presenceChoices.find((choice) => choice.id === status)?.label ?? "Active";
}

export function presenceDotClass(status: PresenceStatus) {
  if (status === "inactive") {
    return "bg-slate-400";
  }

  if (status === "away") {
    return "bg-amber-400";
  }

  return "bg-emerald-500";
}
