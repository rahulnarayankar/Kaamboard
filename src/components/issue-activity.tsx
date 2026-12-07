import { activitySentence } from "@/lib/activity";
import { formatWhen } from "@/lib/format";

export function IssueActivity({
  entries,
}: {
  entries: {
    id: string;
    field: string;
    oldValue: string;
    newValue: string;
    createdAt: string;
    actor: { name: string };
  }[];
}) {
  if (entries.length === 0) {
    return <p className="mt-4 text-sm text-slate">No activity yet.</p>;
  }

  return (
    <ul className="mt-4 grid gap-3">
      {entries.map((entry) => (
        <li key={entry.id} className="rounded-2xl border border-slate/20 bg-white px-4 py-3">
          <p className="text-sm">
            <span className="font-medium">{entry.actor.name}</span>{" "}
            {activitySentence(entry.field, entry.oldValue, entry.newValue)}
          </p>
          {entry.field === "Comment" ? <p className="mt-1 whitespace-pre-wrap text-sm text-slate">{entry.newValue}</p> : null}
          <p className="mt-1 text-sm text-slate">{formatWhen(entry.createdAt)}</p>
        </li>
      ))}
    </ul>
  );
}
