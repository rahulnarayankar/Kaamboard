"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { primaryButtonBlockClass } from "@/components/screen";
import { postJson } from "@/lib/post-json";

const fieldClass =
  "h-10 w-full rounded-lg border border-ink/15 bg-canvas px-3 text-sm text-ink outline-none transition [color-scheme:light] placeholder:text-slate/60 focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/20";

const emptyFields = {
  name: "",
  email: "",
  password: "",
  workspaceName: "",
};

export function RegisterForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState(emptyFields);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setFields(emptyFields);

    const form = new FormData(event.currentTarget);
    const result = await postJson("/api/auth/register", {
      name: form.get("name"),
      email: form.get("email"),
      password: form.get("password"),
      workspaceName: form.get("workspaceName"),
    });

    if (!result.ok) {
      setError(result.error);
      setFields({ ...emptyFields, ...result.fields });
      setPending(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
      <Field label="Name" name="name" autoComplete="name" placeholder="Your name" error={fields.name} />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="you@company.com"
        error={fields.email}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        error={fields.password}
      />
      <Field
        label="Workspace name"
        name="workspaceName"
        autoComplete="organization"
        placeholder="Your team"
        error={fields.workspaceName}
      />
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-red-300 bg-white px-3.5 py-3 text-sm leading-5 text-red-700"
        >
          {error}
        </p>
      ) : null}
      <button type="submit" className={primaryButtonBlockClass} disabled={pending}>
        {pending ? "Creating…" : "Create workspace"}
      </button>
      <p className="text-center text-sm text-slate">
        Already have an account?{" "}
        <Link
          className="font-medium text-ink underline decoration-teal underline-offset-4 hover:text-teal"
          href="/login"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}

function Field({
  label,
  name,
  type = "text",
  autoComplete,
  placeholder,
  error,
}: {
  label: string;
  name: string;
  type?: string;
  autoComplete: string;
  placeholder: string;
  error: string;
}) {
  return (
    <label className="block text-sm font-medium text-slate" htmlFor={name}>
      {label}
      <input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required
        className={`${fieldClass} mt-2`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : undefined}
      />
      {error ? (
        <span id={`${name}-error`} className="mt-2 block text-sm font-normal text-red-700">
          {error}
        </span>
      ) : null}
    </label>
  );
}
