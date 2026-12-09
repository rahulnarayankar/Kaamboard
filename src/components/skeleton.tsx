import { cardClass } from "@/components/screen";

export type PageShape =
  | "projects"
  | "work"
  | "search"
  | "people"
  | "board"
  | "backlog"
  | "messages"
  | "thread"
  | "settings"
  | "dashboard"
  | "chat";

function Bone({ className, onCard = false }: { className: string; onCard?: boolean }) {
  return (
    <div
      className={`motion-safe:animate-pulse rounded-lg motion-reduce:animate-none ${onCard ? "bg-ink/10" : "bg-white"} ${className}`}
      aria-hidden="true"
    />
  );
}

function TitleRow({ actions = false }: { actions?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Bone className="h-9 w-48" />
      {actions ? (
        <div className="grid w-full basis-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:basis-auto sm:justify-end">
          <Bone className="h-10 sm:w-20" />
          <Bone className="h-10 sm:w-20" />
          <Bone className="h-10 sm:w-24" />
          <Bone className="h-10 sm:w-24" />
        </div>
      ) : null}
    </div>
  );
}

function CardRows({ count }: { count: number }) {
  return (
    <div className={`${cardClass} mt-4 grid gap-4 p-5 sm:p-6`}>
      <Bone className="h-5 w-32" onCard />
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="grid gap-2 rounded-2xl border border-slate/15 bg-white px-4 py-3">
          <Bone className="h-3 w-16" onCard />
          <Bone className="h-4 w-2/3" onCard />
          <Bone className="h-3 w-40" onCard />
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton({ shape }: { shape: PageShape }) {
  if (shape === "board") {
    return (
      <div>
        <TitleRow actions />
        <div className="mt-6 grid grid-cols-1 items-start gap-4 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className={`${cardClass} flex flex-col gap-3 p-4`}>
              <Bone className="h-4 w-24" onCard />
              <Bone className="h-16 w-full" onCard />
              <Bone className="h-16 w-full" onCard />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (shape === "search") {
    return (
      <div>
        <TitleRow />
        <div className={`${cardClass} mt-6 grid gap-2 p-5 sm:p-6`}>
          <Bone className="h-4 w-56" onCard />
          <div className="flex items-center gap-3">
            <Bone className="h-12 min-w-0 flex-1" onCard />
            <Bone className="h-12 w-24 shrink-0" onCard />
          </div>
        </div>
      </div>
    );
  }

  if (shape === "settings") {
    return (
      <div>
        <TitleRow actions={shape === "settings"} />
        <div className={`${cardClass} mt-6 grid gap-4 p-6 sm:p-8`}>
          <Bone className="h-5 w-28" onCard />
          <Bone className="h-12 w-full" onCard />
          <Bone className="h-24 w-full" onCard />
          <Bone className="h-12 w-40" onCard />
        </div>
        <div className={`${cardClass} mt-4 grid gap-3 p-6 sm:p-8`}>
          <Bone className="h-5 w-24" onCard />
          <Bone className="h-14 w-full" onCard />
          <Bone className="h-14 w-full" onCard />
        </div>
      </div>
    );
  }

  if (shape === "work" || shape === "backlog" || shape === "messages" || shape === "people") {
    return (
      <div>
        <TitleRow actions={shape === "backlog" || shape === "messages"} />
        <CardRows count={shape === "people" ? 2 : 3} />
      </div>
    );
  }

  if (shape === "chat") {
    return (
      <div>
        <TitleRow />
        <div className="mt-6 grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
          <div className={`${cardClass} grid gap-3 p-4`}>
            <Bone className="h-12 w-full" onCard />
            <Bone className="h-12 w-full" onCard />
            <Bone className="h-12 w-full" onCard />
          </div>
          <div className={`${cardClass} grid gap-3 p-5`}>
            <Bone className="h-5 w-32" onCard />
            <Bone className="h-16 w-full" onCard />
            <Bone className="h-16 w-full" onCard />
          </div>
        </div>
      </div>
    );
  }

  if (shape === "dashboard") {
    return (
      <div>
        <TitleRow />
        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Bone className="h-16 rounded-2xl" />
          <Bone className="h-16 rounded-2xl" />
          <Bone className="h-16 rounded-2xl" />
          <Bone className="h-16 rounded-2xl" />
        </div>
        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          <div className={`${cardClass} grid gap-3 p-5`}>
            <Bone className="h-5 w-32" onCard />
            <Bone className="h-12 w-full" onCard />
            <Bone className="h-12 w-full" onCard />
          </div>
          <div className={`${cardClass} grid gap-3 p-5`}>
            <Bone className="h-5 w-24" onCard />
            <Bone className="h-12 w-full" onCard />
            <Bone className="h-12 w-full" onCard />
          </div>
        </div>
      </div>
    );
  }

  if (shape === "thread") {
    return (
      <div>
        <TitleRow actions />
        <div className={`${cardClass} mt-6 grid gap-3 p-6 sm:p-8`}>
          <Bone className="h-4 w-32" onCard />
          <Bone className="h-4 w-full" onCard />
          <Bone className="h-4 w-5/6" onCard />
          <Bone className="h-4 w-2/3" onCard />
        </div>
        <CardRows count={2} />
      </div>
    );
  }

  return (
    <div>
      <TitleRow />
      <div className="mt-8 grid gap-3">
        <Bone className="h-5 w-36" />
        <div className={`${cardClass} grid gap-3 p-5`}>
          <Bone className="h-3 w-12" onCard />
          <Bone className="h-5 w-40" onCard />
          <Bone className="h-3 w-56" onCard />
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Bone className="h-10" onCard />
            <Bone className="h-10" onCard />
            <Bone className="h-10" onCard />
            <Bone className="h-10" onCard />
          </div>
        </div>
        <div className={`${cardClass} grid gap-3 p-5`}>
          <Bone className="h-3 w-12" onCard />
          <Bone className="h-5 w-32" onCard />
          <Bone className="h-3 w-48" onCard />
        </div>
      </div>
    </div>
  );
}

export function AccountSkeleton() {
  return (
    <div>
      <Bone className="h-4 w-20" />
      <div className={`${cardClass} mt-4 overflow-hidden`}>
        <div className="flex items-center gap-4 border-b border-slate/15 px-5 py-6 sm:px-8">
          <Bone className="h-16 w-16 shrink-0 rounded-2xl" onCard />
          <div className="grid min-w-0 flex-1 gap-2">
            <Bone className="h-7 w-48" onCard />
            <Bone className="h-4 w-40" onCard />
          </div>
        </div>
        <div className="grid gap-3 px-5 py-4 sm:px-8">
          <Bone className="h-4 w-full" onCard />
          <Bone className="h-4 w-2/3" onCard />
          <Bone className="h-4 w-1/2" onCard />
        </div>
      </div>
    </div>
  );
}
