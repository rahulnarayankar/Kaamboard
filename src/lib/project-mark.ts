const marks = [
  "bg-emerald-100 text-emerald-800",
  "bg-sky-100 text-sky-800",
  "bg-orange-100 text-orange-800",
  "bg-fuchsia-100 text-fuchsia-800",
  "bg-indigo-100 text-indigo-800",
];

/** Stable accent chip for a project key, shared by dashboard and projects list. */
export function projectMarkClass(key: string) {
  const total = [...key].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return marks[total % marks.length];
}
