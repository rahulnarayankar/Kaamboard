"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { formatWhen } from "@/lib/format";
import { playMessageTone } from "@/lib/message-tone";
import { postJson, sendJson } from "@/lib/post-json";

type PollOption = { id: string; label: string; votes: number; mine: boolean };

type ChatLine = {
  id: string;
  body: string;
  kind: string;
  language: string;
  createdAt: string;
  author: { id: string; name: string; image?: string | null };
  image: { id: string } | null;
  poll: { id: string; options: PollOption[] } | null;
};

const languages = ["Plain", "JavaScript", "TypeScript", "SQL", "JSON", "HTML", "CSS"];

export function ChatThread({
  roomId,
  messages: initial,
  currentUserId,
  messageTone,
}: {
  roomId: string;
  messages: ChatLine[];
  currentUserId: string;
  messageTone: string;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [mode, setMode] = useState<"text" | "code" | "poll">("text");
  const [menuOpen, setMenuOpen] = useState(false);
  const [options, setOptions] = useState(["", ""]);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const toneRef = useRef(messageTone);
  const messagesRef = useRef(messages);
  toneRef.current = messageTone;
  messagesRef.current = messages;

  useEffect(() => {
    setMessages(initial);
  }, [roomId, initial]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, roomId]);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    function close(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [menuOpen]);

  useEffect(() => {
    let stopped = false;

    async function pull() {
      if (document.visibilityState === "hidden") {
        return;
      }

      try {
        const after = messagesRef.current.at(-1)?.id ?? "";
        const pollIds = messagesRef.current
          .filter((message) => message.poll)
          .map((message) => message.id)
          .join(",");
        const known = messagesRef.current.map((message) => message.id).join(",");
        const params = new URLSearchParams({ sync: "1" });

        if (after) {
          params.set("after", after);
        }

        if (pollIds) {
          params.set("pollIds", pollIds);
        }

        if (known) {
          params.set("known", known);
        }

        const response = await fetch(`/api/chat/rooms/${roomId}?${params}`);

        if (!response.ok || stopped) {
          return;
        }

        const data = (await response.json()) as { messages?: ChatLine[]; polls?: ChatLine[]; removed?: string[] };

        if (stopped) {
          return;
        }

        setMessages((current) => {
          let next = current;
          const incoming = data.messages ?? [];
          const polls = data.polls ?? [];
          const removed = new Set(data.removed ?? []);

          if (removed.size > 0) {
            next = next.filter((message) => !removed.has(message.id));
          }

          if (incoming.length > 0) {
            const merged = [...next];

            for (const message of incoming) {
              if (!merged.some((item) => item.id === message.id)) {
                merged.push(message);
              }
            }

            if (incoming.some((message) => message.author.id !== currentUserId)) {
              playMessageTone(toneRef.current);
            }

            next = merged;
          }

          if (polls.length > 0) {
            next = next.map((message) => polls.find((item) => item.id === message.id) ?? message);
          }

          return fingerprint(current) === fingerprint(next) ? current : next;
        });
      } catch {
        // The next poll retries. A failed refresh should not clear the thread.
      }
    }

    const timer = window.setInterval(() => {
      void pull();
    }, 4000);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void pull();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [roomId, currentUserId]);

  function remember(message: ChatLine) {
    setMessages((current) => {
      const index = current.findIndex((item) => item.id === message.id);
      if (index === -1) {
        return [...current, message];
      }

      return current.map((item) => (item.id === message.id ? message : item));
    });
  }

  function cancelComposer() {
    setMode("text");
    setOptions(["", ""]);
    setError(null);
    setMenuOpen(false);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(true);
    setError(null);
    const payload =
      mode === "code"
        ? { kind: "CODE", body: data.get("code"), language: data.get("language") }
        : mode === "poll"
          ? { kind: "POLL", body: data.get("question"), options: options.map((option) => option.trim()).filter(Boolean) }
          : { body: data.get("body") };
    const result = await postJson<{ message: ChatLine }>(`/api/chat/rooms/${roomId}/messages`, payload);

    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }

    form.reset();
    setOptions(["", ""]);
    setMode("text");
    remember(result.data.message);
    setPending(false);
    router.refresh();
  }

  async function onImage(file: File) {
    setPending(true);
    setError(null);
    const body = new FormData();
    body.set("file", file);
    const response = await fetch(`/api/chat/rooms/${roomId}/images`, { method: "POST", body });
    const data = (await response.json().catch(() => null)) as { message?: ChatLine; error?: string } | null;
    setPending(false);

    if (!response.ok || !data?.message) {
      setError(data?.error ?? "The image could not be sent.");
      return;
    }

    remember(data.message);
    router.refresh();
  }

  async function vote(pollId: string, optionId: string) {
    setError(null);
    const result = await postJson<{ message: ChatLine }>(`/api/chat/polls/${pollId}/vote`, { optionId });

    if (!result.ok) {
      setError(result.error);
      return;
    }

    remember(result.data.message);
  }

  async function removeMessage(messageId: string) {
    setError(null);
    const previous = messagesRef.current;
    setMessages((current) => current.filter((message) => message.id !== messageId));
    const result = await sendJson(`/api/chat/messages/${messageId}`, "DELETE", {});

    if (!result.ok) {
      setMessages(previous);
      setError(result.error);
      return;
    }

    router.refresh();
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite">
        {messages.length === 0 ? (
          <p className="text-sm text-slate">No messages yet. Say hello.</p>
        ) : (
          messages.map((message) => {
            const mine = message.author.id === currentUserId;

            return (
              <article key={message.id} className={`group flex items-end gap-2 ${mine ? "justify-end" : "justify-start"}`}>
                {mine ? null : <Avatar name={message.author.name} image={message.author.image} size="sm" />}
                <div className={`flex max-w-[75%] flex-col ${mine ? "items-end" : "items-start"}`}>
                  {mine ? null : <p className="mb-1 text-xs font-medium text-slate">{message.author.name}</p>}
                  <div className={`flex items-end gap-1 ${mine ? "flex-row-reverse" : "flex-row"}`}>
                    <MessageBody message={message} mine={mine} onVote={vote} />
                    {mine ? (
                      <button
                        type="button"
                        aria-label="Remove message"
                        title="Remove"
                        onClick={() => void removeMessage(message.id)}
                        className="mb-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate opacity-0 transition group-hover:opacity-100 hover:bg-canvas hover:text-ink focus-visible:opacity-100"
                      >
                        <TrashIcon />
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })
        )}
        <div ref={endRef} />
      </div>
      <form className="border-t border-ink/10 px-3 py-3" onSubmit={onSubmit}>
        {mode === "code" ? <CodeFields /> : null}
        {mode === "poll" ? <PollFields options={options} onChange={setOptions} /> : null}
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) {
                void onImage(file);
              }
            }}
          />
          <div ref={menuRef} className="relative">
            {menuOpen ? (
              <div className="absolute bottom-full left-0 z-20 mb-2 w-44 overflow-hidden rounded-xl border border-ink/10 bg-white shadow-lg">
                <MenuItem
                  label="Image"
                  onClick={() => {
                    setMenuOpen(false);
                    fileRef.current?.click();
                  }}
                >
                  <ImageIcon />
                </MenuItem>
                <MenuItem
                  label="Code snippet"
                  onClick={() => {
                    setMenuOpen(false);
                    setMode(mode === "code" ? "text" : "code");
                  }}
                >
                  <CodeIcon />
                </MenuItem>
                <MenuItem
                  label="Poll"
                  onClick={() => {
                    setMenuOpen(false);
                    setMode(mode === "poll" ? "text" : "poll");
                  }}
                >
                  <PollIcon />
                </MenuItem>
              </div>
            ) : null}
            <button
              type="button"
              aria-label="Add"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              onClick={() => setMenuOpen((open) => !open)}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-ink ${menuOpen ? "border-teal bg-teal/10 text-teal" : "border-ink/10 hover:bg-canvas"}`}
            >
              <PlusIcon />
            </button>
          </div>
          {mode === "text" ? (
            <>
              <label className="sr-only" htmlFor="chat-message">
                Message
              </label>
              <input
                id="chat-message"
                name="body"
                required
                maxLength={2000}
                placeholder="Write a message"
                className="h-11 min-w-0 flex-1 rounded-full border border-ink/15 bg-canvas px-4 text-sm text-ink outline-none focus:border-teal focus:bg-white focus:ring-2 focus:ring-teal/20"
              />
            </>
          ) : (
            <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
              <p className="truncate text-sm text-slate">{mode === "code" ? "Code snippet" : "Poll"}</p>
              <button type="button" className="h-10 shrink-0 rounded-lg px-3 text-sm font-medium text-slate hover:bg-canvas hover:text-ink" onClick={cancelComposer}>
                Cancel
              </button>
            </div>
          )}
          <button
            type="submit"
            aria-label={pending ? "Sending" : "Send"}
            disabled={pending}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal text-white transition hover:bg-ink disabled:opacity-60"
          >
            <SendIcon />
          </button>
        </div>
      </form>
      {error ? (
        <p role="alert" className="px-4 pb-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function MessageBody({
  message,
  mine,
  onVote,
}: {
  message: ChatLine;
  mine: boolean;
  onVote: (pollId: string, optionId: string) => void;
}) {
  const stamp = (
    <p className={`mt-1.5 text-right text-[10px] tabular-nums ${mine ? "text-white/70" : "text-slate"}`}>
      {formatWhen(message.createdAt)}
    </p>
  );

  if (message.kind === "IMAGE" && message.image) {
    return (
      <div
        className={`overflow-hidden rounded-2xl border p-1.5 shadow-[0_0_18px_rgba(13,148,136,0.22)] ${
          mine ? "rounded-br-md border-teal/45 bg-teal/5" : "rounded-bl-md border-teal/30 bg-white"
        }`}
      >
        <img src={`/api/chat/images/${message.image.id}`} alt="" className="max-h-64 max-w-full rounded-xl object-contain" />
        <div className="px-2 pb-0.5">{stamp}</div>
      </div>
    );
  }

  if (message.kind === "CODE") {
    return (
      <div className="overflow-hidden rounded-2xl border border-teal/30 bg-ink text-white shadow-[0_0_18px_rgba(13,148,136,0.22)]">
        <p className="border-b border-white/10 px-3 py-1 text-[11px] text-white/70">{message.language || "Plain"}</p>
        <pre className="overflow-x-auto px-3 py-2 text-sm leading-6 whitespace-pre-wrap">{message.body}</pre>
        <div className="px-3 pb-2">
          <p className="text-right text-[10px] text-white/60 tabular-nums">{formatWhen(message.createdAt)}</p>
        </div>
      </div>
    );
  }

  if (message.kind === "POLL" && message.poll) {
    const total = message.poll.options.reduce((sum, option) => sum + option.votes, 0);

    return (
      <div
        className={`w-64 rounded-2xl border px-3 py-3 shadow-[0_0_18px_rgba(13,148,136,0.22)] ${
          mine ? "border-teal/40 bg-teal text-white" : "border-teal/25 bg-canvas text-ink"
        }`}
      >
        <p className="text-sm font-medium">{message.body}</p>
        <ul className="mt-2 grid gap-2">
          {message.poll.options.map((option) => {
            const share = total === 0 ? 0 : Math.round((option.votes / total) * 100);

            return (
              <li key={option.id}>
                <button
                  type="button"
                  onClick={() => onVote(message.poll?.id ?? "", option.id)}
                  className={`w-full rounded-lg px-2 py-1.5 text-left text-sm ${option.mine ? "bg-white text-ink" : mine ? "bg-white/15" : "bg-white"}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span>{option.label}</span>
                    <span className={`text-xs ${mine && !option.mine ? "text-white/70" : "text-slate"}`}>
                      {option.votes} · {share}%
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {stamp}
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border px-3 py-2 text-sm leading-6 whitespace-pre-wrap shadow-[0_0_18px_rgba(13,148,136,0.25)] ${
        mine ? "rounded-br-md border-teal/45 bg-teal text-white" : "rounded-bl-md border-teal/30 bg-white text-ink"
      }`}
    >
      {message.body}
      {stamp}
    </div>
  );
}

function CodeFields() {
  return (
    <div className="mb-3 grid gap-2">
      <label className="text-xs font-medium text-slate">
        Language
        <select name="language" defaultValue="JavaScript" className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-canvas px-2 text-sm text-ink">
          {languages.map((language) => (
            <option key={language}>{language}</option>
          ))}
        </select>
      </label>
      <label className="text-xs font-medium text-slate">
        Snippet
        <textarea name="code" required rows={4} maxLength={4000} placeholder="Paste code" className="mt-1 w-full rounded-lg border border-ink/15 bg-canvas px-3 py-2 font-mono text-sm text-ink outline-none focus:border-teal focus:bg-white" />
      </label>
    </div>
  );
}

function PollFields({ options, onChange }: { options: string[]; onChange: (options: string[]) => void }) {
  return (
    <div className="mb-3 grid gap-2">
      <label className="text-xs font-medium text-slate">
        Question
        <input name="question" required maxLength={200} placeholder="Ask the team" className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-canvas px-3 text-sm text-ink outline-none focus:border-teal focus:bg-white" />
      </label>
      {options.map((option, index) => (
        <input
          key={index}
          value={option}
          required
          maxLength={80}
          placeholder={`Option ${index + 1}`}
          onChange={(event) => onChange(options.map((item, itemIndex) => (itemIndex === index ? event.target.value : item)))}
          className="h-9 rounded-lg border border-ink/15 bg-canvas px-3 text-sm text-ink outline-none focus:border-teal focus:bg-white"
        />
      ))}
      {options.length < 6 ? (
        <button type="button" className="w-fit text-sm font-medium text-teal" onClick={() => onChange([...options, ""])}>
          Add option
        </button>
      ) : null}
    </div>
  );
}

function MenuItem({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className="flex h-10 w-full items-center gap-2.5 px-3 text-left text-sm leading-none text-ink hover:bg-canvas">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center">{children}</span>
      <span>{label}</span>
    </button>
  );
}

function PlusIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function fingerprint(messages: ChatLine[]) {
  return messages
    .map((message) => `${message.id}:${message.poll?.options.map((option) => `${option.votes}${option.mine ? "*" : ""}`).join(",") ?? ""}`)
    .join("|");
}

function ImageIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="5" width="16" height="14" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="9" cy="10" r="1.4" fill="currentColor" />
      <path d="M7 16.5 11 12.5 14 15l2-2 2 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CodeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M9 8 5 12l4 4M15 8l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PollIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 19V10M12 19V5M19 19v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 7h14M10 11v6M14 11v6M9 7l1-2h4l1 2M8 7l1 12h6l1-12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M21 4 10.5 14.5M21 4l-7 16-2.5-7.5L4 10l17-6Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
