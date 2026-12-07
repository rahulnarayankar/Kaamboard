"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { rowButtonClass, rowQuietButtonClass, selectClass } from "@/components/screen";
import { sendJson } from "@/lib/post-json";

type Member = { id: string; name: string; email: string; role: "OWNER" | "MEMBER" };
type Candidate = { id: string; name: string; email: string };

export function ProjectMembers({
  projectId,
  members,
  candidates,
  canManage,
}: {
  projectId: string;
  members: Member[];
  candidates: Candidate[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function changeRole(event: FormEvent<HTMLFormElement>, userId: string) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const role = new FormData(event.currentTarget).get("role");
    const result = await sendJson(`/api/projects/${projectId}/members`, "POST", { userId, role });

    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }

    setPending(false);
    router.refresh();
  }

  async function remove(userId: string, name: string) {
    if (!window.confirm(`Remove ${name} from this project?`)) {
      return;
    }

    setPending(true);
    setError(null);
    const result = await sendJson(`/api/projects/${projectId}/members`, "DELETE", { userId });

    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }

    setPending(false);
    router.refresh();
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setError(null);
    const data = new FormData(form);
    const result = await sendJson(`/api/projects/${projectId}/members`, "POST", {
      userId: data.get("userId"),
      role: data.get("role"),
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
    <div className="flex flex-col gap-4">
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {members.length === 0 ? <p className="text-sm text-slate">No members yet.</p> : null}
      <ul className="mt-4 flex flex-col gap-3">
        {members.map((member) => {
          const owner = member.role === "OWNER";

          return (
            <li
              key={member.id}
              className={
                owner
                  ? "rounded-2xl border-4 border-slate bg-[color-mix(in_srgb,var(--slate)_14%,white)] px-4 py-4 text-ink"
                  : "rounded-2xl border-4 border-teal bg-[color-mix(in_srgb,var(--teal)_22%,white)] px-4 py-4 text-ink"
              }
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium">{member.name}</p>
                  <p className="truncate text-sm text-slate">{member.email}</p>
                </div>
                {canManage ? (
                  <form
                    className="grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 sm:w-auto sm:grid-cols-[9rem_auto_auto]"
                    onSubmit={(event) => changeRole(event, member.id)}
                  >
                    <FieldSelect
                      name="role"
                      defaultValue={member.role}
                      label={`Role for ${member.name}`}
                    >
                      <option value="MEMBER">Member</option>
                      <option value="OWNER">Owner</option>
                    </FieldSelect>
                    <button type="submit" className={rowButtonClass} disabled={pending}>
                      Save
                    </button>
                    <button
                      type="button"
                      className={rowQuietButtonClass}
                      onClick={() => remove(member.id, member.name)}
                      disabled={pending}
                    >
                      Remove
                    </button>
                  </form>
                ) : (
                  <p className="text-sm font-medium text-slate">
                    {owner ? "Owner" : "Member"}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {canManage && candidates.length > 0 ? (
        <form
          className="grid items-center gap-2 border-t border-slate/15 pt-4 sm:grid-cols-[minmax(0,1fr)_9.5rem_auto]"
          onSubmit={add}
        >
          <FieldSelect name="userId" defaultValue={candidates[0]?.id} label="Person to add" required>
            {candidates.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </FieldSelect>
          <FieldSelect name="role" defaultValue="MEMBER" label="Role">
            <option value="MEMBER">Member</option>
            <option value="OWNER">Owner</option>
          </FieldSelect>
          <button type="submit" className={`${rowButtonClass} w-full sm:w-auto`} disabled={pending}>
            Add
          </button>
        </form>
      ) : null}
      {canManage && candidates.length === 0 ? (
        <p className="mt-2 border-t border-slate/15 pt-4 text-sm text-slate">
          Everyone in the workspace is already on this project.
        </p>
      ) : null}
    </div>
  );
}

function FieldSelect({
  name,
  defaultValue,
  label,
  required = false,
  className = "",
  children,
}: {
  name: string;
  defaultValue?: string;
  label: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`relative ${className}`}>
      <select
        name={name}
        required={required}
        defaultValue={defaultValue}
        aria-label={label}
        className={selectClass}
      >
        {children}
      </select>
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-slate" aria-hidden="true">
        ▾
      </span>
    </div>
  );
}
