"use client";

import { useEffect } from "react";
import { LoginWindow } from "@/components/login-window";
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
    <LoginWindow subtitle="The reset link could not be opened.">
      <button type="button" className={primaryButtonClass} onClick={() => retry()}>
        Try again
      </button>
    </LoginWindow>
  );
}
