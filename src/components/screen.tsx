import Link from "next/link";
import type { ReactNode } from "react";

export function Screen({
  title,
  lede,
  children,
}: {
  title: string;
  lede?: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
      <Link href="/" className="text-sm font-medium text-slate">
        Kaamboard
      </Link>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight text-ink">{title}</h1>
      {lede ? (
        <p className="mt-3 text-base leading-7 text-slate">{lede}</p>
      ) : null}
      <div className={`${cardClass} mt-8 p-6`}>
        {children}
      </div>
    </main>
  );
}

export function AuthFields({ count, label }: { count: number; label: string }) {
  return (
    <div className="grid gap-4" role="status" aria-label={label}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="grid gap-2">
          <div className="h-3 w-16 animate-pulse rounded-xl bg-slate/15 motion-reduce:animate-none" aria-hidden="true" />
          <div className="h-12 w-full animate-pulse rounded-xl bg-slate/15 motion-reduce:animate-none" aria-hidden="true" />
        </div>
      ))}
      <div className="h-12 w-full animate-pulse rounded-xl bg-slate/15 motion-reduce:animate-none" aria-hidden="true" />
    </div>
  );
}

export function LoadingState({ title }: { title: string }) {
  return (
    <Screen title={title}>
      <AuthFields count={4} label="Loading" />
    </Screen>
  );
}

export const primaryButtonClass =
  "inline-flex h-10 w-fit items-center justify-center rounded-lg bg-teal px-4 text-sm font-medium text-white transition hover:bg-ink disabled:opacity-60";

export const primaryButtonBlockClass =
  "flex h-10 w-full items-center justify-center rounded-lg bg-teal px-4 text-sm font-medium text-white transition hover:bg-ink disabled:opacity-60";

export const secondaryButtonClass =
  "flex h-10 w-full items-center justify-center rounded-lg border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition hover:bg-ink/5";

export const inputClass =
  "mt-2 h-10 w-full rounded-lg border border-ink/15 bg-canvas px-3 text-sm text-ink outline-none [color-scheme:light] placeholder:text-slate/70 focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/20";

export const linkClass =
  "font-medium text-teal hover:underline";

export const headerButtonClass =
  "inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-ink/15 bg-white px-3 text-sm font-medium text-ink transition hover:bg-ink/5 disabled:opacity-60";

export const cardClass =
  "rounded-2xl border border-ink/10 bg-white text-ink shadow-sm";

export const selectClass =
  "h-10 w-full appearance-none rounded-lg border border-ink/15 bg-canvas px-3 pr-9 text-sm leading-10 text-ink outline-none [color-scheme:light] focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/20";

export const rowButtonClass =
  "inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-teal px-3 text-sm font-medium text-white transition hover:bg-ink disabled:opacity-60";

export const rowQuietButtonClass =
  "inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-ink/15 bg-white px-3 text-sm font-medium text-ink transition hover:bg-ink/5 disabled:opacity-60";
