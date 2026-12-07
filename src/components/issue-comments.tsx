"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { inputClass, primaryButtonClass } from "@/components/screen";
import { postJson } from "@/lib/post-json";

export function IssueComments({
  issueId,
  canEdit,
  comments,
}: {
  issueId: string;
  canEdit: boolean;
  comments: { id: string; body: string; createdAt: string; author: { name: string } }[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(true);
    setError(null);
    const result = await postJson(`/api/issues/${issueId}/comments`, { body: data.get("body") });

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
    <div className="mt-4">
      {comments.length === 0 ? <p className="text-sm text-slate">No comments yet.</p> : null}
      <ul className="grid gap-3">
        {comments.map((comment) => (
          <li key={comment.id} className="rounded-2xl border border-slate/20 bg-white px-4 py-3">
            <p className="text-sm font-medium">
              {comment.author.name}
              <span className="ml-2 font-normal text-slate">{comment.createdAt.slice(0, 16).replace("T", " ")}</span>
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm">{comment.body}</p>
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
          <label className="block text-sm font-medium text-slate">
            Comment
            <textarea name="body" required rows={3} className={`${inputClass} py-3`} />
          </label>
          <p className="text-sm text-slate">Mention a project member with @ and their name.</p>
          <button type="submit" className={primaryButtonClass} disabled={pending}>
            {pending ? "Sending…" : "Add comment"}
          </button>
        </form>
      ) : null}
    </div>
  );
}
