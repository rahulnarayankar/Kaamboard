"use client";

import { useEffect } from "react";
import { AccountFrame } from "@/components/account-frame";
import { primaryButtonClass } from "@/components/screen";

export default function Error({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <AccountFrame>
      <p className="text-sm font-medium text-teal">Account</p>
      <section className="mt-4 rounded-3xl border border-teal/30 bg-mint p-6 text-ink shadow-[0_24px_60px_-28px_rgba(19,27,43,0.85)] sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
        <p className="mt-2 text-base leading-7 text-slate">This page could not be loaded.</p>
        <button type="button" className={`${primaryButtonClass} mt-6`} onClick={() => retry()}>
          Try again
        </button>
      </section>
    </AccountFrame>
  );
}
