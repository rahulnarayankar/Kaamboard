const tones = {
  slate: "bg-ink/10 text-ink",
  sky: "bg-sky-100 text-sky-950",
  amber: "bg-amber-100 text-amber-950",
  emerald: "bg-emerald-100 text-emerald-950",
  rose: "bg-rose-100 text-rose-950",
} as const;

export type CountTone = keyof typeof tones;

export function statusCountTone(category: string): CountTone {
  if (category === "DONE") {
    return "emerald";
  }

  if (category === "IN_PROGRESS") {
    return "sky";
  }

  if (category === "IN_TESTING") {
    return "amber";
  }

  return "slate";
}

export function StatusCount({
  count,
  category,
  tone,
  unit = "issue",
  showUnit = false,
  label: statusLabel,
}: {
  count: number;
  category?: string;
  tone?: CountTone;
  /** Singular unit shown when showUnit is true (e.g. issue → issues). */
  unit?: string;
  showUnit?: boolean;
  /** Optional status name shown before the count when showUnit is true. */
  label?: string;
}) {
  const color = tone ?? (category ? statusCountTone(category) : "slate");
  const unitText = count === 1 ? unit : `${unit}s`;
  const ariaLabel = statusLabel ? `${statusLabel}: ${count} ${unitText}` : `${count} ${unitText}`;

  if (showUnit) {
    return (
      <span
        className={`inline-flex h-9 max-w-full items-center gap-1.5 rounded-full px-3 text-sm font-medium tracking-tight ${tones[color]}`}
        aria-label={ariaLabel}
      >
        {statusLabel ? <span className="truncate font-semibold">{statusLabel}</span> : null}
        <span className="tabular-nums font-semibold">{count}</span>
        <span className="shrink-0 font-medium opacity-80">{unitText}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full px-2 text-sm font-semibold tabular-nums ${tones[color]}`}
      aria-label={ariaLabel}
    >
      {count}
    </span>
  );
}
