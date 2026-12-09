"use client";

import { useEffect } from "react";
import { AccountFrame } from "@/components/account-frame";
import { cardClass, primaryButtonClass } from "@/components/screen";

export function AppRouteError({
  error,
  retry,
  label,
}: {
  error: unknown;
  retry: () => void;
  label: string;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <AccountFrame nav>
      <p className="text-sm font-medium text-slate">{label}</p>
      <section className={`${cardClass} mt-4 p-6 sm:p-8`}>
        <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
        <p className="mt-2 text-base leading-7 text-slate">This page could not be loaded.</p>
        <button type="button" className={`${primaryButtonClass} mt-6`} onClick={() => retry()}>
          Try again
        </button>
      </section>
    </AccountFrame>
  );
}
