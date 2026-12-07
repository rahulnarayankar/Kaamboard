"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { inputClass, primaryButtonClass } from "@/components/screen";
import { postJson } from "@/lib/post-json";

export function ProjectForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState({ name: "", key: "", description: "" });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setFields({ name: "", key: "", description: "" });

    const form = event.currentTarget;
    const data = new FormData(form);
    const result = await postJson<{ project: { id: string } }>("/api/projects", {
      name: data.get("name"),
      key: data.get("key"),
      description: data.get("description"),
    });

    if (!result.ok) {
      setError(result.error);
      setFields({
        name: result.fields.name ?? "",
        key: result.fields.key ?? "",
        description: result.fields.description ?? "",
      });
      setPending(false);
      return;
    }

    form.reset();
    setPending(false);
    router.push(`/projects/${result.data.project.id}/settings`);
    router.refresh();
  }

  return (
    <form className="mt-4 flex flex-col gap-4" onSubmit={onSubmit} noValidate>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <Field label="Name" name="name" error={fields.name} placeholder="Website" />
      <Field label="Key" name="key" error={fields.key} placeholder="WEB" />
      <label className="block text-sm font-medium text-slate" htmlFor="project-description">
        Description
        <textarea
          id="project-description"
          name="description"
          rows={3}
          className={`${inputClass} py-3`}
          placeholder="What this project is for"
        />
        {fields.description ? (
          <span className="mt-2 block font-normal text-red-700">{fields.description}</span>
        ) : null}
      </label>
      <button type="submit" className={primaryButtonClass} disabled={pending}>
        {pending ? "Creating…" : "Create project"}
      </button>
    </form>
  );
}

function Field({
  label,
  name,
  error,
  placeholder,
}: {
  label: string;
  name: string;
  error: string;
  placeholder: string;
}) {
  return (
    <label className="block text-sm font-medium text-slate" htmlFor={`project-${name}`}>
      {label}
      <input
        id={`project-${name}`}
        name={name}
        required={name !== "description"}
        placeholder={placeholder}
        className={inputClass}
        aria-invalid={error ? true : undefined}
      />
      {error ? <span className="mt-2 block font-normal text-red-700">{error}</span> : null}
    </label>
  );
}
