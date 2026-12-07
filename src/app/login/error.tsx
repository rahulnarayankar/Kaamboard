"use client";

import { useEffect } from "react";
import { LoginWindow } from "@/components/login-window";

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
    <LoginWindow subtitle="The sign-in window could not be loaded.">
      <button
        type="button"
        className="flex h-12 w-full items-center justify-center rounded-xl bg-ink text-base font-medium text-mint transition hover:bg-slate"
        onClick={() => retry()}
      >
        Try again
      </button>
    </LoginWindow>
  );
}
