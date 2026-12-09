import type { ReactNode } from "react";

const points = [
  {
    title: "Board",
    body: "See what is in progress, in testing, and done.",
    icon: <ColumnsIcon />,
  },
  {
    title: "Backlog",
    body: "Plan a sprint and pull the next piece of work.",
    icon: <ListIcon />,
  },
  {
    title: "Search",
    body: "Find an issue, a comment, or a message.",
    icon: <SearchIcon />,
  },
];

export function EntryLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-5 py-10 sm:px-8 lg:px-10">
      <div className="grid items-center gap-8 lg:grid-cols-2 lg:grid-rows-[auto_auto] lg:gap-x-16 lg:gap-y-10">
        <header className="lg:col-start-1 lg:row-start-1">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-ink text-xl font-semibold text-white">
              K
            </div>
            <div>
              <p className="text-sm font-medium tracking-wide text-slate">Self-hosted</p>
              <p className="text-lg font-semibold tracking-tight text-ink">Kaamboard</p>
            </div>
          </div>
          <h1 className="mt-8 max-w-xl text-4xl font-semibold tracking-tight text-ink sm:text-5xl sm:leading-[1.05]">
            Keep the work in one place.
          </h1>
          <p className="mt-4 max-w-lg text-lg leading-8 text-slate">
            A board, a backlog, and a message thread for a small team. It runs on your own server.
          </p>
        </header>
        {children}
        <ul className="grid gap-3 lg:col-start-1 lg:row-start-2">
          {points.map((point) => (
            <li
              key={point.title}
              className="flex items-start gap-3 rounded-xl border border-ink/10 bg-white px-4 py-3"
            >
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-canvas text-ink">
                {point.icon}
              </span>
              <span>
                <span className="block text-sm font-medium text-ink">{point.title}</span>
                <span className="mt-0.5 block text-sm leading-5 text-slate">{point.body}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

export function EntryCard({
  eyebrow,
  title,
  lede,
  children,
}: {
  eyebrow: string;
  title: string;
  lede?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-ink/10 bg-white p-6 text-ink shadow-sm sm:p-8 lg:col-start-2 lg:row-span-2 lg:row-start-1">
      <p className="text-sm font-medium text-slate">{eyebrow}</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight">{title}</h2>
      {lede ? <p className="mt-3 text-sm leading-6 text-slate">{lede}</p> : null}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function ColumnsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <rect x="2" y="2.5" width="4" height="13" rx="1.2" stroke="currentColor" strokeWidth="1.5" />
      <rect x="7" y="2.5" width="4" height="8" rx="1.2" stroke="currentColor" strokeWidth="1.5" />
      <rect x="12" y="2.5" width="4" height="10.5" rx="1.2" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M3 4.5h12M3 9h12M3 13.5h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="4.25" stroke="currentColor" strokeWidth="1.5" />
      <path d="M11.2 11.2 15 15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
