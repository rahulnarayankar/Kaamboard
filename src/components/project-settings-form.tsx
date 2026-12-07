"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { inputClass, primaryButtonClass } from "@/components/screen";
import { sendJson } from "@/lib/post-json";

export function ProjectSettingsForm({
  project,
}: {
  project: { id: string; name: string; description: string; archived: boolean };
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setSaved(false);

    const data = new FormData(event.currentTarget);
    const result = await sendJson(`/api/projects/${project.id}`, "PATCH", {
      name: data.get("name"),
      description: data.get("description"),
      archived: data.get("archived") === "on",
    });

    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }

    setSaved(true);
    setPending(false);
    router.refresh();
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit}>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <label className="block text-sm font-medium text-slate" htmlFor="settings-name">
        Name
        <input id="settings-name" name="name" required defaultValue={project.name} className={inputClass} />
      </label>
      <label className="block text-sm font-medium text-slate" htmlFor="settings-description">
        Description
        <textarea
          id="settings-description"
          name="description"
          rows={3}
          defaultValue={project.description}
          className={`${inputClass} py-3`}
        />
      </label>
      <label className="flex min-h-12 items-center gap-3 rounded-xl border border-slate/25 bg-white px-3.5 text-sm font-medium text-ink">
        <input
          name="archived"
          type="checkbox"
          defaultChecked={project.archived}
          className="size-4 shrink-0 accent-ink"
        />
        Archived
      </label>
      <button type="submit" className={primaryButtonClass} disabled={pending}>
        {pending ? "Saving…" : "Save changes"}
      </button>
      {saved ? (
        <p role="status" className="text-sm text-slate">
          Saved.
        </p>
      ) : null}
    </form>
  );
}
