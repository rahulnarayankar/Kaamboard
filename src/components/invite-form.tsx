"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { inputClass, primaryButtonClass } from "@/components/screen";
import { postJson } from "@/lib/post-json";

export function InviteForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState("");
  const [url, setUrl] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setFieldError("");
    setUrl(null);

    const form = event.currentTarget;
    const result = await postJson<{ url: string }>("/api/invites", {
      email: new FormData(form).get("email"),
    });

    if (!result.ok) {
      setError(result.error);
      setFieldError(result.fields.email ?? "");
      setPending(false);
      return;
    }

    form.reset();
    setUrl(result.data.url);
    setPending(false);
    router.refresh();
  }

  return (
    <form className="mt-4 flex flex-col gap-4" onSubmit={onSubmit} noValidate>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <label className="block text-sm font-medium text-slate" htmlFor="invite-email">
        Email
        <input
          id="invite-email"
          name="email"
          type="email"
          autoComplete="off"
          required
          placeholder="grace@example.com"
          className={inputClass}
          aria-invalid={fieldError ? true : undefined}
        />
        {fieldError ? <span className="mt-2 block font-normal text-red-700">{fieldError}</span> : null}
      </label>
      <button type="submit" className={primaryButtonClass} disabled={pending}>
        {pending ? "Creating…" : "Create invite link"}
      </button>
      {url ? (
        <div>
          <p className="text-sm text-slate">Send this link. It is shown only once, and no email is sent.</p>
          <input readOnly value={url} className={inputClass} aria-label="Invite link" />
        </div>
      ) : null}
    </form>
  );
}
