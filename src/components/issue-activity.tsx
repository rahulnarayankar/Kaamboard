import { Avatar } from "@/components/avatar";
import { formatDay, formatWhen } from "@/lib/format";

type Entry = {
  id: string;
  field: string;
  oldValue: string;
  newValue: string;
  createdAt: string;
  actor: { name: string };
};

export function IssueActivity({ entries }: { entries: Entry[] }) {
  if (entries.length === 0) {
    return <p className="mt-4 text-sm text-slate">No activity yet.</p>;
  }

  const groups = groupByDay(entries);

  return (
    <div className="mt-5 space-y-6">
      {groups.map((group) => (
        <section key={group.day}>
          <h3 className="mb-3 text-xs font-semibold tracking-wide text-slate uppercase">{group.label}</h3>
          <ol className="relative space-y-0">
            {group.entries.length > 1 ? (
              <span
                className="pointer-events-none absolute top-4 bottom-4 left-4 w-0.5 -translate-x-1/2 bg-ink/25"
                aria-hidden="true"
              />
            ) : null}
            {group.entries.map((entry, index) => {
              const last = index === group.entries.length - 1;

              return (
                <li key={entry.id} className="relative flex gap-3">
                  <div className="relative z-10 flex w-8 shrink-0 justify-center pt-0.5">
                    <span className="rounded-full bg-white p-0.5 shadow-[0_0_0_2px_#fff]">
                      <Avatar name={entry.actor.name} size="sm" />
                    </span>
                  </div>
                  <div className={`min-w-0 flex-1 ${last ? "pb-0" : "pb-5"}`}>
                    <p className="pt-1 text-sm leading-6 text-ink">
                      <span className="font-semibold">{entry.actor.name}</span>{" "}
                      <ActivityText field={entry.field} oldValue={entry.oldValue} newValue={entry.newValue} />
                    </p>
                    {entry.field === "Comment" ? (
                      <p className="mt-1.5 rounded-lg bg-canvas px-3 py-2 text-sm whitespace-pre-wrap text-slate">
                        {entry.newValue}
                      </p>
                    ) : null}
                    <p className="mt-1 text-xs text-slate">{formatTime(entry.createdAt)}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

function ActivityText({
  field,
  oldValue,
  newValue,
}: {
  field: string;
  oldValue: string;
  newValue: string;
}) {
  if (field === "Issue") {
    return <span className="text-slate">created this issue</span>;
  }

  if (field === "Comment") {
    return <span className="text-slate">added a comment</span>;
  }

  if (field === "File") {
    return (
      <span className="text-slate">
        added the file <Value>{newValue}</Value>
      </span>
    );
  }

  if (!oldValue) {
    return (
      <span className="text-slate">
        set {field} to <Value>{newValue}</Value>
      </span>
    );
  }

  return (
    <span className="text-slate">
      changed {field} from <Value muted>{oldValue}</Value>
      {" to "}
      <Value>{newValue}</Value>
    </span>
  );
}

function Value({ children, muted = false }: { children: string; muted?: boolean }) {
  return (
    <span
      className={`inline rounded-md px-1.5 py-0.5 text-[13px] font-medium ${
        muted ? "bg-ink/5 text-slate line-through decoration-slate/40" : "bg-teal/10 text-ink"
      }`}
    >
      {children || "—"}
    </span>
  );
}

function groupByDay(entries: Entry[]) {
  const map = new Map<string, Entry[]>();

  for (const entry of entries) {
    const day = entry.createdAt.slice(0, 10);
    const bucket = map.get(day);

    if (bucket) {
      bucket.push(entry);
    } else {
      map.set(day, [entry]);
    }
  }

  return [...map.entries()].map(([day, dayEntries]) => ({
    day,
    label: dayHeading(day),
    entries: dayEntries,
  }));
}

function dayHeading(day: string) {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

  if (day === today) {
    return "Today";
  }

  if (day === yesterday) {
    return "Yesterday";
  }

  return formatDay(day);
}

function formatTime(value: string) {
  const full = formatWhen(value);
  const comma = full.indexOf(",");
  return comma >= 0 ? full.slice(comma + 1).trim() : full;
}
