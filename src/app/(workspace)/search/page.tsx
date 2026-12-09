import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AccountFrame, PageHeading, PageLoading, SignedOut } from "@/components/account-frame";
import { cardClass, primaryButtonClass } from "@/components/screen";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { canViewWorkspace } from "@/lib/permissions";
import { searchWork } from "@/lib/search";

export const metadata = {
  title: "Search · Kaamboard",
};

export default function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return (
    <Suspense fallback={<PageLoading label="Loading search…" current="search" shape="search" />}>
      <SearchPanel searchParams={searchParams} />
    </Suspense>
  );
}

async function SearchPanel({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await connection();
  const query = ((await searchParams).q ?? "").trim();

  let actor: Awaited<ReturnType<typeof requireCurrentUser>>;

  try {
    actor = await requireCurrentUser();
  } catch (error) {
    if (error instanceof AuthError) {
      return <SignedOut label="Search" title="You are not signed in" lede="Sign in to search your projects." />;
    }

    throw error;
  }

  const results = query.length >= 2 && canViewWorkspace(actor.role) ? await searchWork(getPrisma(), actor, query) : [];

  return (
    <AccountFrame nav current="search" user={{ name: actor.name, email: actor.email }}>
      <PageHeading title="Search" />
      <form method="get" className={`${cardClass} mt-6 p-5 sm:p-6`}>
        <label className="block text-sm font-medium text-slate" htmlFor="search-q">
          Issues, descriptions, comments, and messages
        </label>
        <div className="mt-2 flex items-center gap-3">
          <input
            id="search-q"
            name="q"
            defaultValue={query}
            className="h-10 min-w-0 flex-1 rounded-lg border border-ink/15 bg-white px-3 text-sm text-ink outline-none [color-scheme:light] focus:border-teal focus:ring-2 focus:ring-teal/20"
          />
          <button type="submit" className={`${primaryButtonClass} shrink-0`}>
            Search
          </button>
        </div>
      </form>
      {query.length > 0 && query.length < 2 ? (
        <p className="mt-4 text-sm text-slate">Enter at least 2 characters.</p>
      ) : null}
      {query.length >= 2 ? (
        <section className={`${cardClass} mt-4 p-5 sm:p-6`}>
          {results.length === 0 ? <p className="text-sm text-slate">Nothing matched.</p> : null}
          <ul className="grid gap-3">
            {results.map((issue) => (
              <li key={issue.id}>
                <Link
                  href={
                    issue.kind === "message"
                      ? `/projects/${issue.projectId}/messages/${issue.id}`
                      : `/projects/${issue.projectId}/issues/${issue.number}`
                  }
                  className="block rounded-2xl border border-slate/20 bg-white px-4 py-3"
                >
                  <p className="text-sm text-slate">
                    {issue.kind === "message" ? "Message" : `${issue.projectKey}-${issue.number}`}
                    {" · "}
                    {issue.projectName}
                  </p>
                  <h2 className="mt-1 text-base font-semibold">{issue.title}</h2>
                  {issue.inComment && !issue.inIssue ? (
                    <p className="mt-1 text-sm text-slate">
                      {issue.kind === "message" ? "Found in a message comment" : "Found in a comment"}
                    </p>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </AccountFrame>
  );
}
