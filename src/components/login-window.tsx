import type { ReactNode } from "react";

export function LoginWindow({
  children,
  subtitle = "Sign in to your workspace",
}: {
  children: ReactNode;
  subtitle?: string;
}) {
  return (
    <main className="relative flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
      <div className="relative w-full max-w-[420px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-mint text-ink shadow-lg shadow-ink/40">
            <BoardMark />
          </div>
          <h1 className="text-[1.75rem] font-semibold tracking-tight text-mint">Kaamboard</h1>
          <p className="mt-2 text-sm leading-6 text-teal">{subtitle}</p>
        </div>
        <section className="rounded-3xl border border-teal/30 bg-mint p-6 text-ink shadow-[0_24px_60px_-28px_rgba(19,27,43,0.85)] sm:p-8">
          {children}
        </section>
      </div>
    </main>
  );
}

function BoardMark() {
  return (
    <span className="text-2xl leading-none font-semibold tracking-tight" aria-hidden="true">
      K
    </span>
  );
}
