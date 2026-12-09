export function ProjectLinks({ figmaUrl, teamName }: { figmaUrl: string; teamName: string | null }) {
  if (!figmaUrl && !teamName) {
    return null;
  }

  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate">
      {teamName ? <span>Team · {teamName}</span> : null}
      {figmaUrl ? (
        <a className="font-medium text-teal hover:underline" href={figmaUrl} target="_blank" rel="noreferrer">
          Open Figma
        </a>
      ) : null}
    </p>
  );
}
