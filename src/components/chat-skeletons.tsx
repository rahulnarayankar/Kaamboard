export function ChatListSkeleton() {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center border-b border-ink/10 px-4">
        <div className="h-4 w-16 animate-pulse rounded bg-ink/10" />
      </div>
      <div className="space-y-3 px-4 py-4">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="flex items-center gap-3">
            <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-ink/10" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-3 w-28 animate-pulse rounded bg-ink/10" />
              <div className="h-2.5 w-40 animate-pulse rounded bg-ink/5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ChatConversationSkeleton() {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-ink/10 px-4">
        <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-ink/10" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-3.5 w-36 animate-pulse rounded bg-ink/10" />
          <div className="h-2.5 w-24 animate-pulse rounded bg-ink/5" />
        </div>
      </div>
      <div className="min-h-0 flex-1 space-y-4 px-4 py-4">
        <div className="ml-auto h-10 w-2/5 animate-pulse rounded-2xl bg-ink/10" />
        <div className="h-10 w-1/2 animate-pulse rounded-2xl bg-ink/5" />
        <div className="ml-auto h-16 w-1/2 animate-pulse rounded-2xl bg-ink/10" />
        <div className="h-10 w-2/5 animate-pulse rounded-2xl bg-ink/5" />
      </div>
      <div className="border-t border-ink/10 px-3 py-3">
        <div className="h-11 animate-pulse rounded-full bg-ink/5" />
      </div>
    </div>
  );
}
