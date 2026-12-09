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
      <p className="text-sm font-medium text-slate">Account</p>
      <section className="mt-4 rounded-2xl border border-ink/10 bg-white p-6 text-ink shadow-sm sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
        <p className="mt-2 text-base leading-7 text-slate">This page could not be loaded.</p>
        <button type="button" className={`${primaryButtonClass} mt-6`} onClick={() => retry()}>
          Try again
        </button>
      </section>
    </AccountFrame>
  );
}
