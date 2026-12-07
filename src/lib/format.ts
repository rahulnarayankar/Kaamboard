const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDay(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);

  if (!year || !month || !day || month < 1 || month > 12) {
    return value;
  }

  return `${day} ${months[month - 1]} ${year}`;
}

export function formatDateRange(start: string, end: string) {
  return `${formatDay(start)} to ${formatDay(end)}`;
}

export function formatWhen(value: string) {
  const date = new Date(value);
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const hour12 = hours % 12 || 12;
  const suffix = hours >= 12 ? "pm" : "am";

  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}, ${hour12}:${minutes} ${suffix}`;
}

export function isOverdue(dueAt: string | null, category: string) {
  if (!dueAt || category === "DONE") {
    return false;
  }

  return dueAt < new Date().toISOString().slice(0, 10);
}
