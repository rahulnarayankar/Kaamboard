import Link from "next/link";
import type { ReactNode } from "react";
import type { SidebarId } from "@/components/app-sidebar";
import { headerButtonClass, primaryButtonBlockClass, cardClass } from "@/components/screen";
import { AccountSkeleton, PageSkeleton, type PageShape } from "@/components/skeleton";

type NavId = SidebarId;

export function AccountFrame({
  action,
  nav = false,
  children,
}: {
  action?: ReactNode;
  user?: { name: string; email: string };
  nav?: boolean;
  current?: NavId;
  children: ReactNode;
}) {
  if (nav) {
    return children;
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-ink/10 bg-white">
        <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-3 px-4 py-3 sm:h-16 sm:px-6 sm:py-0">
          <Link href="/" className="flex shrink-0 items-center gap-3 text-ink">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-sm font-semibold text-white">
              K
            </span>
            <span className="text-base font-semibold tracking-tight">Kaamboard</span>
          </Link>
          {action ? <div className="ml-auto">{action}</div> : null}
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}

export function PageHeading({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="min-w-0 flex-1 text-2xl font-semibold tracking-tight text-ink">{title}</h1>
      {action}
    </div>
  );
}

export function AccountLoading() {
  return (
    <AccountFrame nav current="account">
      <div role="status" aria-label="Loading account">
        <span className="sr-only">Loading account…</span>
        <AccountSkeleton />
      </div>
    </AccountFrame>
  );
}

export function PageLoading({
  label,
  current = "projects",
  shape = "projects",
}: {
  label: string;
  current?: NavId;
  shape?: PageShape;
}) {
  return (
    <AccountFrame nav current={current}>
      <div role="status" aria-label={label}>
        <span className="sr-only">{label}</span>
        <PageSkeleton shape={shape} />
      </div>
    </AccountFrame>
  );
}

export function SignedOut({
  label,
  title,
  lede,
}: {
  label: string;
  title: string;
  lede: string;
}) {
  return (
    <AccountFrame
      action={
        <Link href="/login" className={headerButtonClass}>
          Sign in
        </Link>
      }
    >
      <p className="text-sm font-medium text-slate">{label}</p>
      <section className={`${cardClass} mt-4 p-6 sm:p-8`}>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-base leading-7 text-slate">{lede}</p>
        <Link className={`${primaryButtonBlockClass} mt-6`} href="/login">
          Sign in
        </Link>
      </section>
    </AccountFrame>
  );
}
