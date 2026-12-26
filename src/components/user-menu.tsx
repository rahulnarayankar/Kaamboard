"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { postJson } from "@/lib/post-json";

export function UserMenu({ name, email, compact = false }: { name: string; email: string; compact?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const short = initials(name);

  useEffect(() => {
    if (!open) {
      return;
    }

    function onPointer(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function logout() {
    setPending(true);
    setError(null);
    const result = await postJson("/api/auth/logout", {});

    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }

    router.push("/login");
    router.refresh();
  }

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        className={`flex h-14 w-full items-center gap-3 rounded-lg px-2 text-left hover:bg-ink/5 ${
          compact ? "md:justify-center md:px-0" : ""
        }`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Account menu for ${name}`}
        title={compact ? name : undefined}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-semibold text-white">
          {short}
        </span>
        <span className={`min-w-0 ${compact ? "md:hidden" : ""}`}>
          <span className="block truncate text-sm font-semibold text-ink">{name}</span>
          <span className="block truncate text-xs text-slate">{email}</span>
        </span>
      </button>
      {open ? (
        <div
          id={menuId}
          role="menu"
          className={`absolute bottom-full z-30 mb-2 rounded-xl border border-ink/10 bg-white p-2 text-ink shadow-lg ${
            compact ? "left-0 w-56 md:bottom-0 md:left-full md:mb-0 md:ml-2" : "left-0 w-full"
          }`}
        >
          <div className="flex items-center gap-3 px-2 py-2">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-semibold text-white"
              aria-hidden="true"
            >
              {short}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{name}</span>
              <span className="block truncate text-xs text-slate">{email}</span>
            </span>
          </div>
          <div className="my-1 h-px bg-slate/15" />
          <MenuLink href="/account" current={pathname === "/account"} onNavigate={() => setOpen(false)}>
            Account details
          </MenuLink>
          <div className="my-1 h-px bg-slate/15" />
          {error ? (
            <p role="alert" className="px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          ) : null}
          <button
            type="button"
            role="menuitem"
            className="flex h-10 w-full items-center rounded-xl px-3 text-left text-sm font-medium hover:bg-ink/5 disabled:opacity-60"
            onClick={() => void logout()}
            disabled={pending}
          >
            {pending ? "Signing out…" : "Sign out"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function MenuLink({
  href,
  current,
  onNavigate,
  children,
}: {
  href: string;
  current: boolean;
  onNavigate: () => void;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      aria-current={current ? "page" : undefined}
      className="flex h-10 items-center rounded-xl px-3 text-sm font-medium hover:bg-ink/5"
      onClick={onNavigate}
    >
      {children}
    </Link>
  );
}

function initials(name: string) {
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "");

  return letters.join("") || "K";
}
