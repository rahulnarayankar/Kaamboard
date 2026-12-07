"use client";

import { useState } from "react";
import { inputClass } from "@/components/screen";
import { postJson } from "@/lib/post-json";

export function ResetLinkButton({ userId }: { userId: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);

  async function createLink() {
    setPending(true);
    setError(null);
    const result = await postJson<{ url: string }>("/api/password-resets", { userId });

    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }

    setUrl(result.data.url);
    setPending(false);
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <button
        type="button"
        className="text-sm font-medium text-slate underline decoration-teal underline-offset-4 hover:text-ink disabled:opacity-60"
        onClick={createLink}
        disabled={pending}
      >
        {pending ? "Creating…" : "Reset link"}
      </button>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {url ? <input readOnly value={url} className={`${inputClass} sm:w-80`} aria-label="Password reset link" /> : null}
    </div>
  );
}
