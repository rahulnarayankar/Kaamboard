"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { DialogCloseButton } from "@/components/dialog-close-button";
import { inputClass, primaryButtonClass } from "@/components/screen";
import { messageToneChoices, playMessageTone } from "@/lib/message-tone";
import { presenceChoices, presenceLabel, type PresenceStatus } from "@/lib/presence";
import { sendJson } from "@/lib/post-json";

type Person = { id: string; name: string };

type Profile = {
  id: string;
  name: string;
  email: string;
  role: string;
  phone: string;
  extension: string;
  manager: { id: string; name: string } | null;
  image: string | null;
  messageTone: string;
  presenceStatus: PresenceStatus | string;
  mine: boolean;
};

export function ChatSettings({ userId, others = [] }: { userId: string | null; others?: Person[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [selfProfile, setSelfProfile] = useState<Profile | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [tone, setTone] = useState("chime");
  const [presence, setPresence] = useState<PresenceStatus>("active");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  async function show() {
    setError(null);
    setOpen(true);
    setProfile(null);
    const self = await fetch("/api/account/profile");
    const selfData = (await self.json().catch(() => null)) as { profile?: Profile; people?: Person[]; error?: string } | null;

    if (!self.ok || !selfData?.profile) {
      setError(selfData?.error ?? "Profile could not be loaded.");
      return;
    }

    setSelfProfile(selfData.profile);
    setPeople(selfData.people ?? []);
    setTone(selfData.profile.messageTone || "chime");
    setPresence(
      selfData.profile.presenceStatus === "inactive" || selfData.profile.presenceStatus === "away"
        ? selfData.profile.presenceStatus
        : "active",
    );

    if (!userId) {
      return;
    }

    if (userId === selfData.profile.id) {
      setProfile(selfData.profile);
      return;
    }

    const response = await fetch(`/api/people/${userId}/profile`);
    const data = (await response.json().catch(() => null)) as { profile?: Profile; error?: string } | null;

    if (!response.ok || !data?.profile) {
      setError(data?.error ?? "Profile could not be loaded.");
      return;
    }

    setProfile(data.profile);
  }

  async function openPerson(id: string) {
    setError(null);
    setProfile(null);
    const response = await fetch(`/api/people/${id}/profile`);
    const data = (await response.json().catch(() => null)) as { profile?: Profile; error?: string } | null;

    if (!response.ok || !data?.profile || data.profile.mine) {
      setError(data?.error ?? "Profile could not be loaded.");
      return;
    }

    setProfile(data.profile);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selfProfile || !profile?.mine) {
      return;
    }

    const form = new FormData(event.currentTarget);
    const editingSelf = profile?.mine === true;
    setPending(true);
    setError(null);
    const result = await sendJson<{ profile: Profile }>("/api/account/profile", "PATCH", {
      jobTitle: editingSelf ? form.get("jobTitle") : selfProfile.role,
      phone: editingSelf ? form.get("phone") : selfProfile.phone,
      extension: editingSelf ? form.get("extension") : selfProfile.extension,
      managerId: editingSelf ? form.get("managerId") : (selfProfile.manager?.id ?? ""),
      messageTone: tone,
      presenceStatus: presence,
    });

    setPending(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    setSelfProfile(result.data.profile);
    if (editingSelf) {
      setProfile(result.data.profile);
    }

    setOpen(false);
    router.refresh();
  }

  async function upload(file: File) {
    setPending(true);
    setError(null);
    const body = new FormData();
    body.set("file", file);
    const response = await fetch("/api/account/profile", { method: "POST", body });
    const data = (await response.json().catch(() => null)) as { profile?: Profile; error?: string } | null;
    setPending(false);

    if (!response.ok || !data?.profile) {
      setError(data?.error ?? "The picture could not be saved.");
      return;
    }

    setSelfProfile(data.profile);
    setProfile(data.profile);
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        aria-label="Chat settings"
        onClick={() => void show()}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-ink/10 text-ink hover:bg-canvas"
      >
        <SettingsIcon />
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onMouseDown={() => setOpen(false)}>
          <form
            role="dialog"
            aria-modal="true"
            aria-label={profile?.mine ? "Your profile" : "Profile"}
            className="flex max-h-[calc(100dvh-2rem)] min-h-0 w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white text-ink shadow-xl"
            onMouseDown={(event) => event.stopPropagation()}
            onSubmit={save}
          >
            <header className="relative flex items-center gap-4 border-b border-ink/10 bg-canvas px-6 py-4 pr-14">
              {profile ? <Avatar name={profile.name} image={profile.image} size="lg" presence={profile.presenceStatus} /> : null}
              <div className="min-w-0">
                <p className="text-xs font-medium tracking-wide text-slate uppercase">
                  {profile?.mine ? "Your profile" : userId || profile ? "Profile" : "People"}
                </p>
                <h2 className="truncate text-lg font-semibold tracking-tight">
                  {profile?.name ?? (userId ? "Loading profile…" : "People in this chat")}
                </h2>
                <p className="truncate text-sm text-slate">
                  {profile
                    ? `${profile.role || "Role not set"} · ${presenceLabel(
                        profile.presenceStatus === "inactive" || profile.presenceStatus === "away"
                          ? profile.presenceStatus
                          : "active",
                      )}`
                    : userId
                      ? "\u00a0"
                      : "Choose a person to view their profile."}
                </p>
                {profile?.mine ? (
                  <label className="mt-1 inline-flex cursor-pointer text-sm font-medium text-teal">
                    {pending ? "Uploading…" : "Change picture"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/gif,image/webp"
                      className="sr-only"
                      disabled={pending}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) {
                          void upload(file);
                        }
                      }}
                    />
                  </label>
                ) : null}
              </div>
              <div className="absolute top-3 right-3 [&_button]:hover:bg-white">
                <DialogCloseButton onClick={() => setOpen(false)} />
              </div>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              {!userId && !profile ? (
                others.length === 0 ? (
                  <p className="text-sm text-slate">No one else is in this conversation.</p>
                ) : (
                  <ul className="overflow-hidden rounded-xl border border-ink/10">
                    {others.map((person, index) => (
                      <li key={person.id} className={index === others.length - 1 ? "" : "border-b border-ink/10"}>
                        <button
                          type="button"
                          className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-canvas"
                          onClick={() => void openPerson(person.id)}
                        >
                          <Avatar name={person.name} size="sm" />
                          <span className="text-sm font-medium text-ink">{person.name}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )
              ) : profile ? (
                <>
                  {!userId ? (
                    <button type="button" className="mb-4 text-sm font-medium text-teal" onClick={() => setProfile(null)}>
                      All people
                    </button>
                  ) : null}
                  <ProfileFields profile={profile} people={people} />
                </>
              ) : (
                <p className="text-sm text-slate">Loading profile…</p>
              )}
              {profile?.mine ? (
                <>
                  <fieldset className="mt-6">
                    <legend className="text-sm font-medium text-ink">Availability</legend>
                    <p className="mt-1 text-sm text-slate">Shown next to your name in chat.</p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-3">
                      {presenceChoices.map((choice) => (
                        <label
                          key={choice.id}
                          className={`cursor-pointer rounded-xl border px-3 py-2.5 ${
                            presence === choice.id ? "border-teal bg-teal/10" : "border-ink/10"
                          }`}
                        >
                          <input
                            type="radio"
                            name="presenceStatus"
                            value={choice.id}
                            checked={presence === choice.id}
                            onChange={() => setPresence(choice.id)}
                            className="sr-only"
                          />
                          <span className="flex items-start gap-2">
                            <span className="flex h-5 w-2.5 shrink-0 items-center justify-center" aria-hidden="true">
                              <span
                                className={`h-2.5 w-2.5 rounded-full ${
                                  choice.id === "active"
                                    ? "bg-emerald-500"
                                    : choice.id === "away"
                                      ? "bg-amber-400"
                                      : "bg-slate-400"
                                }`}
                              />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold leading-5 text-ink">{choice.label}</span>
                              <span className="mt-1 block text-xs text-slate">{choice.detail}</span>
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <fieldset className="mt-6">
                    <legend className="text-sm font-medium text-ink">Notification tone</legend>
                    <p className="mt-1 text-sm text-slate">Played when a new message arrives.</p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {messageToneChoices.map((choice) => (
                        <div
                          key={choice.id}
                          className={`flex items-center justify-between rounded-xl border px-3 py-2 ${tone === choice.id ? "border-teal bg-teal/10" : "border-ink/10"}`}
                        >
                          <label className="flex flex-1 items-center gap-2 text-sm">
                            <input type="radio" name="messageTone" value={choice.id} checked={tone === choice.id} onChange={() => setTone(choice.id)} />
                            {choice.label}
                          </label>
                          <button type="button" className="text-sm font-medium text-teal" onClick={() => playMessageTone(choice.id)}>
                            Play
                          </button>
                        </div>
                      ))}
                    </div>
                  </fieldset>
                </>
              ) : null}
              {error ? (
                <p role="alert" className="mt-3 text-sm text-red-700">
                  {error}
                </p>
              ) : null}
            </div>
            {profile?.mine ? (
              <div className="flex justify-end gap-2 border-t border-ink/10 px-6 py-4">
                <button type="button" className="h-10 rounded-lg px-3 text-sm font-medium text-slate hover:text-ink" onClick={() => setOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={primaryButtonClass} disabled={pending}>
                  {pending ? "Saving…" : "Save"}
                </button>
              </div>
            ) : null}
          </form>
        </div>
      ) : null}
    </>
  );
}

function ProfileFields({ profile, people }: { profile: Profile; people: Person[] }) {
  if (!profile.mine) {
    return (
      <dl className="overflow-hidden rounded-xl border border-ink/10">
        <Detail
          label="Availability"
          value={presenceLabel(
            profile.presenceStatus === "inactive" || profile.presenceStatus === "away"
              ? profile.presenceStatus
              : "active",
          )}
        />
        <Detail label="Project manager" value={profile.manager?.name || "Not set"} />
        <Detail label="Email" value={profile.email} />
        <Detail label="Phone number" value={profile.phone || "Not set"} />
        <Detail label="Extension" value={profile.extension || "Not set"} last />
      </dl>
    );
  }

  return (
    <div className="grid gap-3">
      <label className="text-sm font-medium text-slate">
        Role
        <input name="jobTitle" defaultValue={profile.role} maxLength={80} placeholder="Role" className={inputClass} />
      </label>
      <label className="text-sm font-medium text-slate">
        Project manager
        <select name="managerId" defaultValue={profile.manager?.id ?? ""} className={inputClass}>
          <option value="">No project manager</option>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      </label>
      <div className="rounded-xl border border-ink/10 px-4 py-3">
        <p className="text-sm text-slate">Email</p>
        <p className="mt-1 text-sm font-medium break-all text-ink">{profile.email}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium text-slate">
          Phone number
          <input name="phone" defaultValue={profile.phone} maxLength={30} placeholder="Phone number" className={inputClass} />
        </label>
        <label className="text-sm font-medium text-slate">
          Extension
          <input name="extension" defaultValue={profile.extension} maxLength={8} placeholder="Extension" className={inputClass} />
        </label>
      </div>
    </div>
  );
}

function Detail({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  return (
    <div className={`grid gap-1 px-4 py-3 sm:grid-cols-[9.5rem_1fr] sm:items-center ${last ? "" : "border-b border-ink/10"}`}>
      <dt className="text-sm text-slate">{label}</dt>
      <dd className="text-sm font-medium break-all text-ink">{value}</dd>
    </div>
  );
}

function SettingsIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M11 3H13C13.5523 3 14 3.44772 14 4V4.56879C14 4.99659 14.2871 5.36825 14.6822 5.53228C15.0775 5.69638 15.5377 5.63384 15.8403 5.33123L16.2426 4.92891C16.6331 4.53838 17.2663 4.53838 17.6568 4.92891L19.071 6.34312C19.4616 6.73365 19.4615 7.36681 19.071 7.75734L18.6688 8.1596C18.3661 8.46223 18.3036 8.92247 18.4677 9.31774C18.6317 9.71287 19.0034 10 19.4313 10L20 10C20.5523 10 21 10.4477 21 11V13C21 13.5523 20.5523 14 20 14H19.4312C19.0034 14 18.6318 14.2871 18.4677 14.6822C18.3036 15.0775 18.3661 15.5377 18.6688 15.8403L19.071 16.2426C19.4616 16.6331 19.4616 17.2663 19.071 17.6568L17.6568 19.071C17.2663 19.4616 16.6331 19.4616 16.2426 19.071L15.8403 18.6688C15.5377 18.3661 15.0775 18.3036 14.6822 18.4677C14.2871 18.6318 14 19.0034 14 19.4312V20C14 20.5523 13.5523 21 13 21H11C10.4477 21 10 20.5523 10 20V19.4313C10 19.0034 9.71287 18.6317 9.31774 18.4677C8.92247 18.3036 8.46223 18.3661 8.1596 18.6688L7.75732 19.071C7.36679 19.4616 6.73363 19.4616 6.34311 19.071L4.92889 17.6568C4.53837 17.2663 4.53837 16.6331 4.92889 16.2426L5.33123 15.8403C5.63384 15.5377 5.69638 15.0775 5.53228 14.6822C5.36825 14.2871 4.99659 14 4.56879 14H4C3.44772 14 3 13.5523 3 13V11C3 10.4477 3.44772 10 4 10L4.56877 10C4.99658 10 5.36825 9.71288 5.53229 9.31776C5.6964 8.9225 5.63386 8.46229 5.33123 8.15966L4.92891 7.75734C4.53838 7.36681 4.53838 6.73365 4.92891 6.34313L6.34312 4.92891C6.73365 4.53839 7.36681 4.53839 7.75734 4.92891L8.15966 5.33123C8.46228 5.63386 8.9225 5.6964 9.31776 5.53229C9.71288 5.36825 10 4.99658 10 4.56876V4C10 3.44772 10.4477 3 11 3Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M14 12C14 13.1046 13.1046 14 12 14C10.8954 14 10 13.1046 10 12C10 10.8954 10.8954 10 12 10C13.1046 10 14 10.8954 14 12Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}
