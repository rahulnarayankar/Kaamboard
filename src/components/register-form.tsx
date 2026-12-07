"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { inputClass, linkClass, primaryButtonClass } from "@/components/screen";
import { postJson } from "@/lib/post-json";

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

    router.push("/account");
    router.refresh();
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
      <Field label="Name" name="name" autoComplete="name" error={fields.name} />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        error={fields.email}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        error={fields.password}
      />
      <Field
        label="Workspace name"
        name="workspaceName"
        autoComplete="organization"
        error={fields.workspaceName}
      />
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : (
        <p className="text-sm text-slate">The first account becomes the owner.</p>
      )}
      <button type="submit" className={primaryButtonClass} disabled={pending}>
        {pending ? "Creating…" : "Create workspace"}
      </button>
      <p className="text-sm text-slate">
        Already have an account?{" "}
        <a className={linkClass} href="/login">
          Sign in
        </a>
      </p>
    </form>
  );
}

function Field({
  label,
  name,
  type = "text",
  autoComplete,
  error,
}: {
  label: string;
  name: string;
  type?: string;
  autoComplete: string;
  error: string;
}) {
  return (
    <label className="block text-sm font-medium" htmlFor={name}>
      {label}
      <input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        required
        className={inputClass}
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
