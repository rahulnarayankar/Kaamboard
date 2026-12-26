"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { UserMenu } from "@/components/user-menu";

const links = [
  { href: "/dashboard", label: "Dashboard", id: "dashboard" },
  { href: "/my-work", label: "My work", id: "my-work" },
  { href: "/projects", label: "Projects", id: "projects" },
  { href: "/chat", label: "Chat", id: "chat" },
  { href: "/people", label: "People", id: "people" },
] as const;

const collapseKey = "kaamboard.sidebarCollapsed";

export type SidebarId = (typeof links)[number]["id"] | "search" | "account";

function sectionFromPath(pathname: string): SidebarId {
  if (pathname.startsWith("/chat")) return "chat";
  if (pathname.startsWith("/people")) return "people";
  if (pathname.startsWith("/projects")) return "projects";
  if (pathname.startsWith("/my-work")) return "my-work";
  if (pathname.startsWith("/search")) return "search";
  if (pathname.startsWith("/account")) return "account";
  return "dashboard";
}

export function AppSidebar({
  user,
  current,
  initialCollapsed = false,
}: {
  user?: { name: string; email: string };
  current?: SidebarId;
  initialCollapsed?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const close = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    const stored = window.localStorage.getItem(collapseKey);
    if (stored !== "0" && stored !== "1") {
      persistCollapsed(initialCollapsed);
      return;
    }

    const next = stored === "1";
    persistCollapsed(next);
    if (next !== initialCollapsed) {
      setCollapsed(next);
    }
  }, [initialCollapsed]);

  function toggleCollapsed() {
    setCollapsed((value) => {
      const next = !value;
      persistCollapsed(next);
      return next;
    });
  }

  return (
    <>
      <Suspense fallback={null}>
        <CloseMenuOnNavigate onNavigate={close} />
      </Suspense>
      <div className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-ink/10 bg-white px-4 md:hidden">
        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-ink/15 text-ink"
          aria-expanded={open}
          aria-controls="app-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((value) => !value)}
        >
          <span className="flex w-4 flex-col gap-1" aria-hidden="true">
            <span className="h-0.5 rounded-full bg-current" />
            <span className="h-0.5 rounded-full bg-current" />
            <span className="h-0.5 rounded-full bg-current" />
          </span>
        </button>
        <Link href="/dashboard" className="flex items-center gap-2 text-ink">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink text-sm font-semibold text-white">
            K
          </span>
          <span className="text-base font-semibold tracking-tight">Kaamboard</span>
        </Link>
      </div>
      {open ? (
        <button
          type="button"
          className="fixed inset-x-0 bottom-0 top-14 z-30 bg-ink/40 md:hidden"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        />
      ) : null}
      <aside
        id="app-menu"
        className={`fixed top-14 bottom-0 left-0 z-40 flex w-64 flex-col overflow-y-auto border-r border-ink/10 bg-white transition-[width,transform] md:sticky md:inset-y-0 md:top-0 md:z-0 md:h-dvh md:shrink-0 md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        } ${collapsed ? "md:w-20 md:overflow-visible" : "md:w-60"}`}
      >
        <div className={`hidden items-center py-5 md:flex ${collapsed ? "justify-center px-2" : "justify-between gap-2 px-4"}`}>
          <Link href="/dashboard" className={`flex items-center text-ink ${collapsed ? "justify-center" : "gap-3"}`} title="Kaamboard">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-sm font-semibold text-white">
              K
            </span>
            <span className={`text-base font-semibold tracking-tight ${collapsed ? "md:hidden" : ""}`}>Kaamboard</span>
          </Link>
          {collapsed ? null : (
            <button
              type="button"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate hover:bg-ink/5 hover:text-ink"
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              onClick={toggleCollapsed}
            >
              <CollapseIcon collapsed={false} />
            </button>
          )}
        </div>
        {collapsed ? (
          <div className="hidden px-2 pb-2 md:block">
            <button
              type="button"
              className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg text-slate hover:bg-ink/5 hover:text-ink"
              aria-label="Expand sidebar"
              title="Expand sidebar"
              onClick={toggleCollapsed}
            >
              <CollapseIcon collapsed />
            </button>
          </div>
        ) : null}
        {collapsed ? (
          <div className="hidden px-2 pb-3 md:block">
            <NavTip label="Search">
              <Link
                href="/search"
                className="flex h-11 w-full items-center justify-center rounded-lg text-slate hover:bg-ink/5 hover:text-ink"
                aria-label="Search"
              >
                <SearchIcon />
              </Link>
            </NavTip>
          </div>
        ) : null}
        <form action="/search" className={`px-3 pb-3 ${collapsed ? "md:hidden" : ""}`}>
          <label className="sr-only" htmlFor="sidebar-search">
            Search
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate" aria-hidden="true">
              <SearchIcon />
            </span>
            <input
              id="sidebar-search"
              name="q"
              type="search"
              placeholder="Search…"
              className="h-9 w-full rounded-lg border border-ink/10 bg-canvas pr-3 pl-9 text-sm text-ink outline-none placeholder:text-slate/70 focus:border-teal focus:bg-white"
            />
          </div>
        </form>
        <nav className={`flex flex-col gap-1 ${collapsed ? "px-2 md:px-2" : "px-3"}`}>
          <Suspense fallback={null}>
            <SidebarLinks current={current} collapsed={collapsed} />
          </Suspense>
        </nav>
        <TeamLinks collapsed={collapsed} />
        <div className={`mt-auto border-t border-ink/10 ${collapsed ? "p-2" : "p-3"}`}>
          {user ? (
            <UserMenu name={user.name} email={user.email} compact={collapsed} />
          ) : (
            <div className="h-14 rounded-lg bg-canvas" aria-hidden="true" />
          )}
        </div>
      </aside>
    </>
  );
}

function SidebarLinks({ current, collapsed }: { current?: SidebarId; collapsed: boolean }) {
  const pathname = usePathname();
  const section = sectionFromPath(pathname) ?? current;

  return links.map((link) => {
    const active = section === link.id;
    const item = (
      <Link
        key={link.id}
        href={link.href}
        className={`${
          active
            ? "flex h-11 items-center gap-2.5 rounded-lg bg-ink/10 px-3 text-sm font-medium text-ink"
            : "flex h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-slate hover:bg-ink/5 hover:text-ink"
        } ${collapsed ? "md:w-full md:justify-center md:gap-0 md:px-0" : ""}`}
        aria-current={active ? "page" : undefined}
        aria-label={link.label}
      >
        <NavIcon id={link.id} active={active} large={collapsed} />
        <span className={collapsed ? "md:hidden" : ""}>{link.label}</span>
      </Link>
    );

    if (!collapsed) {
      return item;
    }

    return (
      <NavTip key={link.id} label={link.label}>
        {item}
      </NavTip>
    );
  });
}

function NavIcon({
  id,
  active,
  large = false,
}: {
  id: (typeof links)[number]["id"];
  active: boolean;
  large?: boolean;
}) {
  const className = `${active ? "text-ink" : "text-slate"} shrink-0`;
  const size = large ? 24 : 22;

  if (id === "dashboard") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }

  if (id === "my-work") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <rect x="5" y="4" width="14" height="16" rx="2" stroke="currentColor" strokeWidth="1.8" />
        <path d="M9 4.5h6v2.5H9z" stroke="currentColor" strokeWidth="1.8" />
        <path d="M9 12h6M9 16h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (id === "projects") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M3.5 7.5A2.5 2.5 0 0 1 6 5h3.2l2 2H18a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5v-9Z"
          stroke="currentColor"
          strokeWidth="1.8"
        />
      </svg>
    );
  }

  if (id === "chat") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M5 16.5 3.5 20 8 18.2A8.5 8.5 0 1 0 5 16.5Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M8.5 10.5h7M8.5 13.5h4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="9" cy="9" r="2.8" stroke="currentColor" strokeWidth="1.8" />
      <path d="M4.5 18c.7-2.4 2.5-3.6 4.5-3.6s3.8 1.2 4.5 3.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="16.5" cy="9.5" r="2.1" stroke="currentColor" strokeWidth="1.8" />
      <path d="M16 14.4c1.6.3 2.8 1.3 3.4 3.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

let rememberedTeams: { id: string; name: string }[] | null = null;

function TeamLinks({ collapsed }: { collapsed: boolean }) {
  const [teams, setTeams] = useState<{ id: string; name: string }[] | null>(null);

  useEffect(() => {
    let gone = false;

    if (rememberedTeams) {
      setTeams(rememberedTeams);
    }

    fetch("/api/teams")
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("teams"))))
      .then((data: { teams?: { id: string; name: string }[] }) => {
        rememberedTeams = data.teams ?? [];
        if (!gone) {
          setTeams(rememberedTeams);
        }
      })
      .catch(() => {
        if (!gone) {
          setTeams([]);
        }
      });

    return () => {
      gone = true;
    };
  }, []);

  return (
    <div className={`mt-6 ${collapsed ? "px-2" : "px-3"}`}>
      <h2
        className={`flex h-10 items-center rounded-lg bg-ink/10 px-3 text-xs font-medium tracking-wide text-ink uppercase ${
          collapsed ? "md:hidden" : ""
        }`}
      >
        Teams
      </h2>
      {teams && teams.length === 0 ? (
        <p className={`px-3 py-2 text-sm text-slate ${collapsed ? "md:hidden" : ""}`}>No teams yet.</p>
      ) : null}
      <ul className="mt-1 flex flex-col gap-1">
        {teams?.map((team) => {
          const link = (
            <Link
              href={`/dashboard?view=list&team=${team.id}`}
              className={`flex h-10 items-center gap-2.5 rounded-lg px-3 text-sm text-ink hover:bg-ink/5 ${
                collapsed ? "md:h-11 md:w-full md:justify-center md:gap-0 md:px-0" : ""
              }`}
              aria-label={team.name}
            >
              <svg
                width={collapsed ? 22 : 20}
                height={collapsed ? 22 : 20}
                viewBox="0 0 24 24"
                fill="none"
                className="shrink-0 text-slate"
                aria-hidden="true"
              >
                <path d="M12 4.5 20 8.5 12 12.5 4 8.5 12 4.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                <path d="M20 12.5 12 16.5 4 12.5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                <path d="M20 16 12 20 4 16" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
              </svg>
              <span className={`truncate ${collapsed ? "md:hidden" : ""}`}>{team.name}</span>
            </Link>
          );

          return (
            <li key={team.id}>
              {collapsed ? <NavTip label={team.name}>{link}</NavTip> : link}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function NavTip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="group relative block w-full">
      {children}
      <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-full z-50 ml-2 hidden -translate-y-1/2 rounded-md bg-ink px-2 py-1 text-xs font-medium whitespace-nowrap text-white shadow-sm group-hover:md:block group-focus-within:md:block">
        {label}
      </span>
    </span>
  );
}

function persistCollapsed(collapsed: boolean) {
  const value = collapsed ? "1" : "0";
  window.localStorage.setItem(collapseKey, value);
  document.cookie = `${collapseKey}=${value}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

function SearchIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M16 16.5 20.5 21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function CollapseIcon({ collapsed }: { collapsed: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {collapsed ? (
        <path d="M9 6.5 14.5 12 9 17.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M15 6.5 9.5 12 15 17.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

function CloseMenuOnNavigate({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();

  useEffect(() => {
    onNavigate();
  }, [pathname, onNavigate]);

  return null;
}
