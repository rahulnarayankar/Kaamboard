"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { presenceChoices, type PresenceStatus } from "@/lib/presence";
import { sendJson } from "@/lib/post-json";

type ProfilePatch = {
  jobTitle: string;
  phone: string;
  extension: string;
  managerId: string;
  messageTone: string;
};

export function PresencePicker({
  value,
  profile,
  compact = false,
}: {
  value: PresenceStatus | string;
  profile: ProfilePatch;
  compact?: boolean;
}) {
  const router = useRouter();
  const [presence, setPresence] = useState<PresenceStatus>(
    value === "inactive" || value === "away" ? value : "active",
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function choose(next: PresenceStatus) {
    if (next === presence || pending) {
      return;
    }

    const previous = presence;
    setPresence(next);
    setPending(true);
    setError(null);
    const result = await sendJson("/api/account/profile", "PATCH", {
      ...profile,
      presenceStatus: next,
    });
    setPending(false);

    if (!result.ok) {
      setPresence(previous);
      setError(result.error);
      return;
    }

    router.refresh();
  }

  return (
    <div>
      <fieldset>
        {!compact ? (
          <>
            <legend className="text-sm font-medium text-ink">Availability</legend>
            <p className="mt-1 text-sm text-slate">Shown next to your name in chat.</p>
          </>
        ) : (
          <legend className="sr-only">Availability</legend>
        )}
        <div className={`mt-3 grid gap-2 ${compact ? "" : "sm:grid-cols-3"}`}>
          {presenceChoices.map((choice) => {
            const selected = presence === choice.id;

            return (
              <button
                key={choice.id}
                type="button"
                disabled={pending}
                onClick={() => void choose(choice.id)}
                className={`rounded-xl border px-3 py-2.5 text-left transition disabled:opacity-60 ${
                  selected ? "border-teal bg-teal/10" : "border-ink/10 hover:bg-canvas"
                }`}
              >
                <span className="flex items-start gap-2">
                  <span className="flex h-5 w-2.5 shrink-0 items-center justify-center" aria-hidden="true">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        choice.id === "active" ? "bg-emerald-500" : choice.id === "away" ? "bg-amber-400" : "bg-slate-400"
                      }`}
                    />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-5 text-ink">{choice.label}</span>
                    {!compact ? <span className="mt-1 block text-xs text-slate">{choice.detail}</span> : null}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
