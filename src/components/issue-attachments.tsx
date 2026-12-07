"use client";

import { useRef, useState, type DragEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { primaryButtonClass } from "@/components/screen";

export function IssueAttachments({
  issueId,
  canEdit,
  files,
}: {
  issueId: string;
  canEdit: boolean;
  files: { id: string; filename: string; size: number }[];
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [filename, setFilename] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function takeFile(file: File | undefined) {
    const input = inputRef.current;

    if (!file || !input) {
      return;
    }

    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    setFilename(file.name);
    setError(null);
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    takeFile(event.dataTransfer.files[0]);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setError(null);

    let response: Response;

    try {
      response = await fetch(`/api/issues/${issueId}/attachments`, { method: "POST", body: new FormData(form) });
    } catch {
      setError("The request could not be sent.");
      setPending(false);
      return;
    }

    const data = (await response.json().catch(() => null)) as { error?: string } | null;

    if (!response.ok) {
      setError(data?.error ?? "Something went wrong.");
      setPending(false);
      return;
    }

    form.reset();
    setFilename(null);
    setPending(false);
    router.refresh();
  }

  return (
    <div className="mt-4">
      {files.length === 0 ? <p className="text-sm text-slate">No files yet.</p> : null}
      <ul className="grid gap-2">
        {files.map((file) => (
          <li key={file.id}>
            <a className="text-sm font-medium text-slate underline decoration-teal underline-offset-4" href={`/api/files/${file.id}`}>
              {file.filename}
            </a>
            <span className="ml-2 text-sm text-slate">{formatSize(file.size)}</span>
          </li>
        ))}
      </ul>
      {canEdit ? (
        <form className="mt-4 grid gap-3" onSubmit={onSubmit}>
          {error ? (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          ) : null}
          <label
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={
              dragging
                ? "flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-ink bg-white px-4 py-6 text-center"
                : "flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate/40 bg-white px-4 py-6 text-center hover:border-ink"
            }
          >
            <input
              ref={inputRef}
              name="file"
              type="file"
              required
              className="sr-only"
              onChange={(event) => setFilename(event.target.files?.[0]?.name ?? null)}
            />
            {filename ? (
              <>
                <span className="text-base font-medium text-ink">{filename}</span>
                <span className="mt-1 text-sm text-slate">Choose a different file</span>
              </>
            ) : (
              <>
                <span className="text-base font-medium text-ink">Choose a file</span>
                <span className="mt-1 text-sm text-slate">or drop it in this box</span>
              </>
            )}
          </label>
          <button type="submit" className={primaryButtonClass} disabled={pending || !filename}>
            {pending ? "Uploading…" : "Upload file"}
          </button>
        </form>
      ) : null}
    </div>
  );
}

function formatSize(size: number) {
  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${Math.ceil(size / 1024)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
