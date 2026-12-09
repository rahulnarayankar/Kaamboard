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
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-ink text-xl font-semibold text-white">
            <BoardMark />
          </div>
          <h1 className="text-[1.75rem] font-semibold tracking-tight text-ink">Kaamboard</h1>
          <p className="mt-2 text-sm leading-6 text-slate">{subtitle}</p>
        </div>
        <section className="rounded-2xl border border-ink/10 bg-white p-6 text-ink shadow-sm sm:p-8">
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
