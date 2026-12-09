"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { inputClass, primaryButtonBlockClass } from "@/components/screen";
import { postJson } from "@/lib/post-json";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setFieldError("");

    const result = await postJson("/api/password-resets/complete", {
      token,
      password: new FormData(event.currentTarget).get("password"),
    });

    if (!result.ok) {
      setError(result.error);
      setFieldError(result.fields.password ?? "");
      setPending(false);
      return;
    }

    router.push("/login");
    router.refresh();
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <label className="block text-sm font-medium text-slate" htmlFor="reset-password">
        New password
        <input
          id="reset-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          className={inputClass}
          aria-invalid={fieldError ? true : undefined}
        />
        {fieldError ? <span className="mt-2 block font-normal text-red-700">{fieldError}</span> : null}
      </label>
      <button type="submit" className={primaryButtonBlockClass} disabled={pending}>
        {pending ? "Saving…" : "Save password"}
      </button>
    </form>
  );
}
