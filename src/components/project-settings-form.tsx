"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { inputClass, primaryButtonClass, selectClass } from "@/components/screen";
import { sendJson } from "@/lib/post-json";

export function ProjectSettingsForm({
  project,
  teams,
}: {
  project: { id: string; name: string; description: string; archived: boolean; figmaUrl: string; teamId: string | null };
  teams: { id: string; name: string }[];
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
      figmaUrl: data.get("figmaUrl"),
      teamId: data.get("teamId"),
      archived: data.get("archived") === "on",
    });

    if (!result.ok) {
      setError(result.fields.figmaUrl || result.fields.teamId || result.error);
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
      <label className="block text-sm font-medium text-slate" htmlFor="settings-figma">
        Figma link
        <input
          id="settings-figma"
          name="figmaUrl"
          type="url"
          inputMode="url"
          placeholder="https://www.figma.com/design/…"
          defaultValue={project.figmaUrl}
          className={inputClass}
        />
      </label>
      <label className="block text-sm font-medium text-slate" htmlFor="settings-team">
        Team
        <span className="relative mt-2 block">
          <select id="settings-team" name="teamId" defaultValue={project.teamId ?? ""} className={selectClass}>
            <option value="">No team</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-slate" aria-hidden="true">
            ▾
          </span>
        </span>
        <span className="mt-2 block font-normal text-slate">
          {teams.length === 0
            ? "Create a team on People, then choose it here. This tags the project for filters; it does not change who can open it."
            : "Tags this project for team filters and the sidebar. It does not change who can open the project."}
        </span>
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
