import Link from "next/link";
import { headerButtonClass } from "@/components/screen";

const links = [
  { id: "board", label: "Board", href: (id: string) => `/projects/${id}/board` },
  { id: "issues", label: "Issues", href: (id: string) => `/projects/${id}/issues` },
  { id: "backlog", label: "Backlog", href: (id: string) => `/projects/${id}/backlog` },
  { id: "messages", label: "Messages", href: (id: string) => `/projects/${id}/messages` },
  { id: "settings", label: "Settings", href: (id: string) => `/projects/${id}/settings` },
] as const;

export function ProjectNav({ projectId, current }: { projectId: string; current: (typeof links)[number]["id"] }) {
  return (
    <div className="grid w-full basis-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:basis-auto sm:justify-end">
      {links
        .filter((link) => link.id !== current)
        .map((link) => (
          <Link key={link.id} href={link.href(projectId)} className={`${headerButtonClass} w-full sm:w-auto`}>
            {link.label}
          </Link>
        ))}
    </div>
  );
}
