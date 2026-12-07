import Link from "next/link";
import type { ReactNode } from "react";
import { LogoutButton } from "@/components/logout-button";
import { headerButtonClass, primaryButtonClass, cardClass } from "@/components/screen";
import { AccountSkeleton, PageSkeleton, type PageShape } from "@/components/skeleton";

const links = [
  { href: "/my-work", label: "My work", id: "my-work" },
  { href: "/projects", label: "Projects", id: "projects" },
  { href: "/search", label: "Search", id: "search" },
  { href: "/people", label: "People", id: "people" },
  { href: "/account", label: "Account", id: "account" },
] as const;

export function AccountFrame({
  action,
  nav = false,
  current,
  children,
}: {
  action?: ReactNode;
  nav?: boolean;
  current?: (typeof links)[number]["id"];
  children: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-teal/25">
        <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 sm:h-16 sm:flex-nowrap sm:justify-between sm:gap-6 sm:px-6 sm:py-0">
          <Link href={nav ? "/projects" : "/"} className="order-1 flex shrink-0 items-center gap-3 text-mint">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-mint text-sm font-semibold text-ink">
              K
            </span>
            <span className="hidden text-base font-semibold tracking-tight sm:inline">Kaamboard</span>
          </Link>
          {nav ? (
            <nav className="order-3 flex w-full flex-wrap items-center gap-1 text-sm font-medium sm:order-2 sm:w-auto sm:flex-nowrap sm:gap-2">
              {links.map((link) => {
                const active = current === link.id;

                return (
                  <Link
                    key={link.id}
                    href={link.href}
                    className={
                      active
                        ? "inline-flex h-10 items-center whitespace-nowrap rounded-xl bg-mint px-2 text-ink sm:px-3"
                        : "inline-flex h-10 items-center whitespace-nowrap rounded-xl px-2 text-mint/75 hover:bg-mint/10 hover:text-mint sm:px-3"
                    }
                    aria-current={active ? "page" : undefined}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          ) : null}
          {action ? <div className="order-2 ml-auto sm:order-3 sm:ml-0">{action}</div> : null}
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}

export function PageHeading({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="min-w-0 flex-1 text-3xl font-semibold tracking-tight text-mint">{title}</h1>
      {action}
    </div>
  );
}

export function AccountLoading() {
  return (
    <AccountFrame nav current="account" action={<LogoutButton variant="header" />}>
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
  current?: (typeof links)[number]["id"];
  shape?: PageShape;
}) {
  return (
    <AccountFrame nav current={current} action={<LogoutButton variant="header" />}>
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
      <p className="text-sm font-medium text-teal">{label}</p>
      <section className={`${cardClass} mt-4 p-6 sm:p-8`}>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-base leading-7 text-slate">{lede}</p>
        <Link className={`${primaryButtonClass} mt-6`} href="/login">
          Sign in
        </Link>
      </section>
    </AccountFrame>
  );
}
