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
        className="flex h-10 w-full items-center justify-center rounded-lg bg-teal text-sm font-medium text-white transition hover:bg-ink"
        onClick={() => retry()}
      >
        Try again
      </button>
    </LoginWindow>
  );
}
