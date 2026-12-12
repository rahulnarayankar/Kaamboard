"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { DialogCloseButton } from "@/components/dialog-close-button";
import { InviteForm } from "@/components/invite-form";
import { ProjectForm } from "@/components/project-form";
import { inputClass, primaryButtonClass, selectClass } from "@/components/screen";
import { postJson } from "@/lib/post-json";

type ProjectChoice = { id: string; name: string; key: string };

export function TaskSort({ mode }: { mode: string }) {
  const router = useRouter();

  return (
    <select
      aria-label="Task order"
      className="h-9 rounded-lg border border-ink/10 bg-canvas px-2 text-sm text-ink outline-none"
      value={mode}
      onChange={(event) => {
        const next = event.target.value;
        router.push(next === "mine" ? "/dashboard" : `/dashboard?tasks=${next}`);
      }}
    >
      <option value="mine">Nearest due date</option>
      <option value="updated">Recently updated</option>
      <option value="open">All open work</option>
    </select>
  );
}

export function QuickActions({
  canCreateProject,
  canInvite,
  projects,
}: {
  canCreateProject: boolean;
  canInvite: boolean;
  projects: ProjectChoice[];
}) {
  const [dialog, setDialog] = useState<"project" | "task" | "invite" | "team" | null>(null);

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ActionCard
          title="Create project"
          detail="A place for a team's work"
          tone="bg-emerald-100 text-emerald-700"
          wash="from-emerald-50/80 to-white"
          icon={<FolderIcon />}
          onClick={() => setDialog("project")}
        />
        <ActionCard
          title="Create task"
          detail="Add work to a project"
          tone="bg-sky-100 text-sky-700"
          wash="from-sky-50/80 to-white"
          icon={<CheckIcon />}
          onClick={() => setDialog("task")}
        />
        <ActionCard
          title="Invite people"
          detail="Bring someone into the workspace"
          tone="bg-fuchsia-100 text-fuchsia-700"
          wash="from-fuchsia-50/70 to-white"
          icon={<PeopleIcon />}
          onClick={() => setDialog("invite")}
        />
        <ActionCard
          title="New team"
          detail="Group people who work together"
          tone="bg-orange-100 text-orange-700"
          wash="from-orange-50/80 to-white"
          icon={<TeamIcon />}
          onClick={() => setDialog("team")}
        />
      </div>
      {dialog === "project" ? (
        <Dialog title="Create project" onClose={() => setDialog(null)}>
          {canCreateProject ? (
            <ProjectForm />
          ) : (
            <p className="mt-3 text-sm text-slate">Only the workspace owner can create a project.</p>
          )}
        </Dialog>
      ) : null}
      {dialog === "task" ? (
        <Dialog title="Create task" onClose={() => setDialog(null)}>
          <TaskForm projects={projects} />
        </Dialog>
      ) : null}
      {dialog === "invite" ? (
        <Dialog title="Invite people" onClose={() => setDialog(null)}>
          {canInvite ? <InviteForm /> : <p className="mt-3 text-sm text-slate">Only the workspace owner can invite people.</p>}
        </Dialog>
      ) : null}
      {dialog === "team" ? (
        <Dialog title="New team" onClose={() => setDialog(null)}>
          <TeamForm />
        </Dialog>
      ) : null}
    </>
  );
}

function ActionCard({
  title,
  detail,
  tone,
  wash,
  icon,
  onClick,
}: {
  title: string;
  detail: string;
  tone: string;
  wash: string;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-3 rounded-2xl border border-ink/10 bg-gradient-to-br ${wash} px-4 py-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-md`}
    >
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>{icon}</span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-ink">{title}</span>
        <span className="mt-0.5 block truncate text-xs text-slate">{detail}</span>
      </span>
    </button>
  );
}

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 px-4 py-10" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-lg rounded-2xl bg-white p-6 text-ink shadow-lg"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <DialogCloseButton onClick={onClose} />
        </div>
        {children}
      </div>
    </div>
  );
}

function TaskForm({ projects }: { projects: ProjectChoice[] }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const projectId = String(data.get("projectId") ?? "");
    setPending(true);
    setError(null);
    const dueAt = data.get("dueAt");
    const result = await postJson<{ issue: { number: number } }>(`/api/projects/${projectId}/issues`, {
      title: data.get("title"),
      type: "TASK",
      priority: "MEDIUM",
      dueAt: typeof dueAt === "string" && dueAt ? dueAt : null,
    });

    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }

    router.push(`/projects/${projectId}/issues/${result.data.issue.number}`);
    router.refresh();
  }

  if (projects.length === 0) {
    return <p className="mt-3 text-sm text-slate">Join a project before creating a task.</p>;
  }

  return (
    <form className="mt-4 grid gap-3" onSubmit={onSubmit}>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <label className="block text-sm font-medium text-slate">
        Project
        <select name="projectId" className={`${selectClass} mt-2`} defaultValue={projects[0]?.id}>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.key} · {project.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm font-medium text-slate">
        Title
        <input name="title" required className={inputClass} placeholder="What needs doing?" />
      </label>
      <label className="block text-sm font-medium text-slate">
        Due date
        <input name="dueAt" type="date" className={inputClass} />
      </label>
      <button type="submit" className={primaryButtonClass} disabled={pending}>
        {pending ? "Creating…" : "Create task"}
      </button>
    </form>
  );
}

function TeamForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    const result = await postJson("/api/teams", { name: data.get("name") });

    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }

    router.push("/people");
    router.refresh();
  }

  return (
    <form className="mt-4 grid gap-3" onSubmit={onSubmit}>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <label className="block text-sm font-medium text-slate">
        Team name
        <input name="name" required className={inputClass} placeholder="Design" />
      </label>
      <button type="submit" className={primaryButtonClass} disabled={pending}>
        {pending ? "Creating…" : "Create team"}
      </button>
    </form>
  );
}

function FolderIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2h7.5A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5v-9Z" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="4" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8 12.5 11 15.5 16.5 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PeopleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="9" r="3" stroke="currentColor" strokeWidth="1.8" />
      <path d="M4.5 18.5c.6-2.4 2.4-3.5 4.5-3.5s3.9 1.1 4.5 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="16.5" cy="9.5" r="2.2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M16 15c1.6.2 2.9 1.1 3.5 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function TeamIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 4.5 20 8.5 12 12.5 4 8.5 12 4.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M20 12.5 12 16.5 4 12.5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M20 16 12 20 4 16" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}
