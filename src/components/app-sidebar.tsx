"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { UserMenu } from "@/components/user-menu";

const links = [
  { href: "/dashboard", label: "Dashboard", id: "dashboard" },
  { href: "/my-work", label: "My work", id: "my-work" },
  { href: "/projects", label: "Projects", id: "projects" },
  { href: "/chat", label: "Chat", id: "chat" },
  { href: "/people", label: "People", id: "people" },
] as const;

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
}: {
  user?: { name: string; email: string };
  current?: SidebarId;
}) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => {
    setOpen(false);
  }, []);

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
        className={`fixed top-14 bottom-0 left-0 z-40 flex w-64 flex-col overflow-y-auto border-r border-ink/10 bg-white transition-transform md:sticky md:inset-y-0 md:top-0 md:z-0 md:h-dvh md:w-60 md:shrink-0 md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <Link href="/dashboard" className="hidden items-center gap-3 px-5 py-5 text-ink md:flex">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-sm font-semibold text-white">
            K
          </span>
          <span className="text-base font-semibold tracking-tight">Kaamboard</span>
        </Link>
        <form action="/search" className="px-3 pb-3">
          <label className="sr-only" htmlFor="sidebar-search">
            Search
          </label>
          <input
            id="sidebar-search"
            name="q"
            type="search"
            placeholder="Search…"
            className="h-9 w-full rounded-lg border border-ink/10 bg-canvas px-3 text-sm text-ink outline-none placeholder:text-slate/70 focus:border-teal focus:bg-white"
          />
        </form>
        <nav className="flex flex-col gap-1 px-3">
          <Suspense fallback={null}>
            <SidebarLinks current={current} />
          </Suspense>
        </nav>
        <TeamLinks />
        <div className="mt-auto border-t border-ink/10 p-3">
          {user ? (
            <UserMenu name={user.name} email={user.email} />
          ) : (
            <div className="h-14 rounded-lg bg-canvas" aria-hidden="true" />
          )}
        </div>
      </aside>
    </>
  );
}

function SidebarLinks({ current }: { current?: SidebarId }) {
  const pathname = usePathname();
  const section = sectionFromPath(pathname) ?? current;

  return links.map((link) => {
    const active = section === link.id;

    return (
      <Link
        key={link.id}
        href={link.href}
        className={
          active
            ? "flex h-10 items-center rounded-lg bg-ink/10 px-3 text-sm font-medium text-ink"
            : "flex h-10 items-center rounded-lg px-3 text-sm font-medium text-slate hover:bg-ink/5 hover:text-ink"
        }
        aria-current={active ? "page" : undefined}
      >
        {link.label}
      </Link>
    );
  });
}

let rememberedTeams: { id: string; name: string }[] | null = null;

function TeamLinks() {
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
    <div className="mt-6 px-3">
      <h2 className="flex h-10 items-center rounded-lg bg-ink/10 px-3 text-xs font-medium tracking-wide text-ink uppercase">
        Teams
      </h2>
      {teams && teams.length === 0 ? <p className="px-3 py-2 text-sm text-slate">No teams yet.</p> : null}
      <ul className="mt-1 flex flex-col gap-1">
        {teams?.map((team) => (
          <li key={team.id}>
            <Link
              href={`/dashboard?view=list&team=${team.id}`}
              className="flex h-9 items-center rounded-lg px-3 text-sm text-ink hover:bg-ink/5"
            >
              {team.name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CloseMenuOnNavigate({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();

  useEffect(() => {
    onNavigate();
  }, [pathname, onNavigate]);

  return null;
}
