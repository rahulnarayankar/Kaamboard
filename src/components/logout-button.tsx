"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { headerButtonClass, primaryButtonClass } from "@/components/screen";
import { postJson } from "@/lib/post-json";

export function LogoutButton({ variant = "block" }: { variant?: "block" | "header" }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const header = variant === "header";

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
    <div className={header ? "flex shrink-0 flex-col items-end gap-2" : "mt-8"}>
      {error ? (
        <p role="alert" className={header ? "text-sm text-red-300" : "mb-3 text-sm text-red-700"}>
          {error}
        </p>
      ) : null}
      <button
        type="button"
        className={
          header
            ? headerButtonClass
            : primaryButtonClass
        }
        onClick={logout}
        disabled={pending}
      >
        Sign out
      </button>
    </div>
  );
}
