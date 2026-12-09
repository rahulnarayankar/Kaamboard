"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { cardClass, inputClass, primaryButtonClass, rowQuietButtonClass } from "@/components/screen";
import { postJson, sendJson } from "@/lib/post-json";

type Person = { id: string; name: string };
type Team = {
  id: string;
  name: string;
  canDelete: boolean;
  members: { id: string; name: string }[];
};

export function TeamForm({ people }: { people: Person[] }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(true);
    setError(null);
    const result = await postJson("/api/teams", {
      name: data.get("name"),
      memberIds: data.getAll("memberIds").filter((value): value is string => typeof value === "string"),
    });

    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }

    form.reset();
    setPending(false);
    router.refresh();
  }

  return (
    <form className="mt-4 grid gap-4" onSubmit={onSubmit}>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <label className="block text-sm font-medium text-slate" htmlFor="team-name">
        Team name
        <input id="team-name" name="name" required placeholder="Engineering" className={inputClass} />
      </label>
      {people.length > 0 ? (
        <fieldset className="grid gap-2">
          <legend className="text-sm font-medium text-slate">People</legend>
          {people.map((person) => (
            <label key={person.id} className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="memberIds" value={person.id} className="h-4 w-4 accent-ink" />
              {person.name}
            </label>
          ))}
        </fieldset>
      ) : null}
      <button type="submit" className={primaryButtonClass} disabled={pending}>
        {pending ? "Creating…" : "Create team"}
      </button>
    </form>
  );
}

export function TeamList({ teams }: { teams: Team[] }) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function remove(teamId: string) {
    setPendingId(teamId);
    setError(null);
    const result = await sendJson(`/api/teams/${teamId}`, "DELETE", {});

    if (!result.ok) {
      setError(result.error);
      setPendingId(null);
      return;
    }

    setPendingId(null);
    router.refresh();
  }

  if (teams.length === 0) {
    return <p className="mt-3 text-slate">No teams yet.</p>;
  }

  return (
    <div className="mt-3 grid gap-3">
      {error ? (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      ) : null}
      <ul className="grid gap-3">
        {teams.map((team) => (
          <li key={team.id} className={`${cardClass} px-5 py-4`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">{team.name}</h3>
                <p className="mt-1 text-sm text-slate">{team.members.map((member) => member.name).join(", ")}</p>
              </div>
              {team.canDelete ? (
                <button
                  type="button"
                  className={rowQuietButtonClass}
                  disabled={pendingId === team.id}
                  onClick={() => void remove(team.id)}
                >
                  {pendingId === team.id ? "Deleting…" : "Delete"}
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
