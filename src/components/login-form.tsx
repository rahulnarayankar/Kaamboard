"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { postJson } from "@/lib/post-json";

const fieldClass =
  "h-10 w-full rounded-lg border border-ink/15 bg-canvas px-3 text-sm text-ink outline-none transition [color-scheme:light] placeholder:text-slate/60 focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/20";

export function LoginForm({ next = "/dashboard" }: { next?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState({ email: "", password: "" });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setFields({ email: "", password: "" });

    const form = new FormData(event.currentTarget);
    const result = await postJson("/api/auth/login", {
      email: form.get("email"),
      password: form.get("password"),
    });

    if (!result.ok) {
      setError(result.error);
      setFields({
        email: result.fields.email ?? "",
        password: result.fields.password ?? "",
      });
      setPending(false);
      return;
    }

    router.push(next);
    router.refresh();
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-red-300 bg-white px-3.5 py-3 text-sm leading-5 text-red-700"
        >
          {error}
        </p>
      ) : null}

      <div>
        <label
          className="mb-2 block text-sm font-medium text-slate"
          htmlFor="email"
        >
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@company.com"
          className={fieldClass}
          aria-invalid={fields.email ? true : undefined}
          aria-describedby={fields.email ? "email-error" : undefined}
        />
        {fields.email ? (
          <span id="email-error" className="mt-2 block text-sm text-red-700">
            {fields.email}
          </span>
        ) : null}
      </div>

      <div>
        <label
          className="mb-2 block text-sm font-medium text-slate"
          htmlFor="password"
        >
          Password
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            placeholder="Enter your password"
            className={`${fieldClass} pr-16`}
            aria-invalid={fields.password ? true : undefined}
            aria-describedby={fields.password ? "password-error" : undefined}
          />
          <button
            type="button"
            className="absolute top-1/2 right-3 -translate-y-1/2 text-sm font-medium text-slate hover:text-ink"
            onClick={() => setShowPassword((current) => !current)}
            aria-pressed={showPassword}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
        {fields.password ? (
          <span id="password-error" className="mt-2 block text-sm text-red-700">
            {fields.password}
          </span>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="mt-1 flex h-10 w-full items-center justify-center rounded-lg bg-teal text-sm font-medium text-white transition hover:bg-ink disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>

      <p className="text-center text-sm text-slate">
        New workspace?{" "}
        <a
          className="font-medium text-ink underline decoration-teal underline-offset-4 hover:text-teal"
          href="/register"
        >
          Create one
        </a>
      </p>
    </form>
  );
}
