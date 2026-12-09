import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { cardClass, headerButtonClass, rowButtonClass } from "@/components/screen";
import { formatDay } from "@/lib/format";
import { projectMarkClass } from "@/lib/project-mark";

type ProjectPerson = {
  id: string;
  name: string;
  image: string | null;
  role: string;
};

type ProjectCardModel = {
  id: string;
  name: string;
  key: string;
  description: string;
  teamName: string | null;
  archivedAt: Date | null;
  createdAt: string;
  role: string | null;
  owners: string[];
  people: ProjectPerson[];
  openCount: number;
  memberCount: number;
};

const AVATAR_LIMIT = 5;

export function ProjectCard({ project }: { project: ProjectCardModel }) {
  const archived = Boolean(project.archivedAt);
  const ownerLabel = project.owners.length > 1 ? "Owners" : "Owner";
  const owners = project.people.filter((person) => person.role === "OWNER");
  const shownPeople = project.people.slice(0, AVATAR_LIMIT);
  const hiddenPeople = Math.max(0, project.people.length - shownPeople.length);

  return (
    <li
      className={`${cardClass} flex h-full flex-col overflow-hidden transition hover:border-ink/20 ${
        archived ? "opacity-80" : ""
      }`}
    >
      <Link
        href={`/projects/${project.id}/board`}
        className="flex flex-1 flex-col gap-4 p-5 sm:p-6"
      >
        <div className="flex items-start gap-3">
          <span
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-sm font-semibold tracking-wide ${projectMarkClass(project.key)}`}
          >
            {project.key.slice(0, 3)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold tracking-wide text-slate uppercase">{project.key}</p>
              {archived ? (
                <span className="rounded-full bg-ink/10 px-2 py-0.5 text-xs font-medium text-slate">Archived</span>
              ) : null}
              <span className="rounded-full bg-canvas px-2 py-0.5 text-xs font-medium text-slate">
                {project.role === "OWNER" ? "Owner" : "Member"}
              </span>
            </div>
            <h3 className="mt-1 truncate text-lg font-semibold tracking-tight text-ink">{project.name}</h3>
            {project.description ? (
              <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate">{project.description}</p>
            ) : (
              <p className="mt-1 text-sm text-slate/70">No description</p>
            )}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 border-t border-ink/10 pt-4 text-sm">
          <div>
            <dt className="text-xs font-medium tracking-wide text-slate uppercase">Open work</dt>
            <dd className="mt-1 font-semibold text-ink">
              {project.openCount} {project.openCount === 1 ? "issue" : "issues"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium tracking-wide text-slate uppercase">People</dt>
            <dd className="mt-1">
              {project.people.length === 0 ? (
                <span className="font-semibold text-ink">0 members</span>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="flex -space-x-2">
                    {shownPeople.map((person) => (
                      <span
                        key={person.id}
                        className="rounded-full ring-2 ring-white"
                        title={person.name}
                      >
                        <Avatar name={person.name} image={person.image} size="sm" />
                      </span>
                    ))}
                    {hiddenPeople > 0 ? (
                      <span
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-ink/10 text-xs font-semibold text-slate ring-2 ring-white"
                        title={`${hiddenPeople} more`}
                      >
                        +{hiddenPeople}
                      </span>
                    ) : null}
                  </div>
                  <span className="text-xs text-slate">
                    {project.memberCount} {project.memberCount === 1 ? "member" : "members"}
                  </span>
                </div>
              )}
            </dd>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <dt className="text-xs font-medium tracking-wide text-slate uppercase">{ownerLabel}</dt>
            <dd className="mt-1">
              {owners.length === 0 ? (
                <span className="text-ink">Not set</span>
              ) : (
                <ul className="flex flex-col gap-1.5">
                  {owners.map((owner) => (
                    <li key={owner.id} className="flex min-w-0 items-center gap-2">
                      <Avatar name={owner.name} image={owner.image} size="sm" />
                      <span className="truncate text-ink">{owner.name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <dt className="text-xs font-medium tracking-wide text-slate uppercase">
              {project.teamName ? "Team" : "Created"}
            </dt>
            <dd className="mt-1 truncate text-ink">
              {project.teamName ?? formatDay(project.createdAt.slice(0, 10))}
            </dd>
          </div>
        </dl>
      </Link>

      <div className="flex flex-wrap gap-2 border-t border-ink/10 bg-canvas/60 px-5 py-3 sm:px-6">
        <Link href={`/projects/${project.id}/board`} className={rowButtonClass}>
          Board
        </Link>
        <Link href={`/projects/${project.id}/backlog`} className={headerButtonClass}>
          Backlog
        </Link>
        <Link href={`/projects/${project.id}/messages`} className={headerButtonClass}>
          Messages
        </Link>
        <Link href={`/projects/${project.id}/settings`} className={`${headerButtonClass} sm:ml-auto`}>
          Settings
        </Link>
      </div>
    </li>
  );
}
