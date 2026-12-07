"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { inputClass, primaryButtonClass } from "@/components/screen";
import { postJson } from "@/lib/post-json";

export function MessageForm({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(true);
    setError(null);
    const result = await postJson(`/api/projects/${projectId}/messages`, {
      title: data.get("title"),
      body: data.get("body"),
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
      <label className="block text-sm font-medium text-slate">
        Title
        <input name="title" required className={inputClass} />
      </label>
      <label className="block text-sm font-medium text-slate">
        Message
        <textarea name="body" rows={4} className={`${inputClass} py-3`} />
      </label>
      <button type="submit" className={primaryButtonClass} disabled={pending}>
        {pending ? "Posting…" : "Post message"}
      </button>
    </form>
  );
}
