"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { inputClass, primaryButtonBlockClass } from "@/components/screen";
import { postJson } from "@/lib/post-json";

export function AcceptInviteForm({
  token,
  mode,
}: {
  token: string;
  mode: "new" | "join";
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState({ name: "", password: "" });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setFields({ name: "", password: "" });

    const data = new FormData(event.currentTarget);
    const result = await postJson("/api/invites/accept", {
      token,
      name: data.get("name") || undefined,
      password: data.get("password") || undefined,
    });

    if (!result.ok) {
      setError(result.error);
      setFields({
        name: result.fields.name ?? "",
        password: result.fields.password ?? "",
      });
      setPending(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {mode === "new" ? (
        <>
          <label className="block text-sm font-medium text-slate" htmlFor="invite-name">
            Name
            <input id="invite-name" name="name" autoComplete="name" required className={inputClass} />
            {fields.name ? <span className="mt-2 block font-normal text-red-700">{fields.name}</span> : null}
          </label>
          <label className="block text-sm font-medium text-slate" htmlFor="invite-password">
            Password
            <input
              id="invite-password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              className={inputClass}
            />
            {fields.password ? (
              <span className="mt-2 block font-normal text-red-700">{fields.password}</span>
            ) : null}
          </label>
        </>
      ) : null}
      <button type="submit" className={primaryButtonBlockClass} disabled={pending}>
        {pending ? "Joining…" : "Join the workspace"}
      </button>
    </form>
  );
}
