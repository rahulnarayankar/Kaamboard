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
      <Link href="/" className="text-sm font-medium text-teal">
        Kaamboard
      </Link>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight text-mint">{title}</h1>
      {lede ? (
        <p className="mt-3 text-base leading-7 text-teal">{lede}</p>
      ) : null}
      <div className="mt-8 rounded-3xl border border-teal/30 bg-mint p-6 text-ink shadow-[0_24px_60px_-28px_rgba(19,27,43,0.85)]">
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
  "flex h-12 w-full items-center justify-center rounded-xl bg-ink px-5 text-base font-medium text-mint transition hover:bg-slate disabled:opacity-60";

export const secondaryButtonClass =
  "flex h-12 w-full items-center justify-center rounded-xl border border-slate/35 bg-white px-5 text-base font-medium text-ink transition hover:border-ink hover:bg-slate hover:text-mint";

export const inputClass =
  "mt-2 w-full rounded-xl border border-slate/25 bg-white px-3 py-3 text-base text-ink outline-none [color-scheme:light] focus:border-teal focus:ring-4 focus:ring-teal/25";

export const linkClass =
  "font-medium text-slate underline decoration-teal underline-offset-4 hover:text-ink";

export const headerButtonClass =
  "inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-xl border border-teal/50 px-4 text-sm font-medium text-mint transition hover:bg-mint hover:text-ink disabled:opacity-60";

export const cardClass =
  "rounded-3xl border border-teal/30 bg-mint text-ink shadow-[0_24px_60px_-28px_rgba(19,27,43,0.85)]";

export const selectClass =
  "h-11 w-full appearance-none rounded-xl border border-slate/25 bg-white px-3 pr-9 text-base leading-[2.75rem] text-ink outline-none [color-scheme:light] focus:border-teal focus:ring-4 focus:ring-teal/25";

export const rowButtonClass =
  "inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-ink px-4 text-sm font-medium text-mint transition hover:bg-slate disabled:opacity-60";

export const rowQuietButtonClass =
  "inline-flex h-11 shrink-0 items-center justify-center rounded-xl border border-slate/30 bg-white px-4 text-sm font-medium text-ink transition hover:border-ink disabled:opacity-60";
