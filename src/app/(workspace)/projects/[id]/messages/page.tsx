import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AccountFrame, PageHeading, PageLoading, SignedOut } from "@/components/account-frame";
import { MessageForm } from "@/components/message-form";
import { ProjectLinks } from "@/components/project-links";
import { ProjectNav } from "@/components/project-nav";
import { cardClass } from "@/components/screen";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { formatWhen } from "@/lib/format";
import { listMessages } from "@/lib/messages";
import { canPostMessages } from "@/lib/permissions";

export const metadata = {
  title: "Messages · Kaamboard",
};

export default function MessagesPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageLoading label="Loading messages…" shape="messages" />}>
      <MessagesPanel params={params} />
    </Suspense>
  );
}

async function MessagesPanel({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  let actor: Awaited<ReturnType<typeof requireCurrentUser>>;

  try {
    actor = await requireCurrentUser();
  } catch (error) {
    if (error instanceof AuthError) {
      return <SignedOut label="Messages" title="You are not signed in" lede="Sign in to read messages." />;
    }

    throw error;
  }

  let result: Awaited<ReturnType<typeof listMessages>>;

  try {
    result = await listMessages(getPrisma(), actor, id);
  } catch (error) {
    if (error instanceof AuthError && error.status === 404) {
      return (
        <AccountFrame nav current="projects" user={{ name: actor.name, email: actor.email }}>
          <p className="text-sm font-medium text-slate">Messages</p>
          <section className={`${cardClass} mt-4 p-6 sm:p-8`}>
            <h1 className="text-2xl font-semibold tracking-tight">Project not found</h1>
            <p className="mt-2 text-base leading-7 text-slate">This project is not available to you.</p>
            <Link className="mt-6 inline-block text-sm font-medium text-slate underline decoration-teal underline-offset-4" href="/projects">
              Back to projects
            </Link>
          </section>
        </AccountFrame>
      );
    }

    throw error;
  }

  return (
    <AccountFrame nav current="projects" user={{ name: actor.name, email: actor.email }}>
      <PageHeading title={result.project.name} action={<ProjectNav projectId={result.project.id} current="messages" />} />
      <ProjectLinks figmaUrl={result.project.figmaUrl} teamName={result.project.teamName} />
      {canPostMessages(result.role) ? (
        <section className={`${cardClass} mt-6 p-6 sm:p-8`}>
          <h2 className="text-lg font-semibold">New message</h2>
          <MessageForm projectId={result.project.id} />
        </section>
      ) : null}
      <section className="mt-6">
        {result.messages.length === 0 ? <p className="text-sm text-slate">No messages yet.</p> : null}
        <ul className="grid gap-3">
          {result.messages.map((message) => (
            <li key={message.id}>
              <Link href={`/projects/${result.project.id}/messages/${message.id}`} className={`${cardClass} block p-5`}>
                <h2 className="text-lg font-semibold">{message.title}</h2>
                {message.body ? <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate">{message.body}</p> : null}
                <p className="mt-2 text-sm text-slate">
                  {message.author.name}
                  {" · "}
                  {formatWhen(message.createdAt)}
                  {" · "}
                  {message.commentCount} {message.commentCount === 1 ? "comment" : "comments"}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </AccountFrame>
  );
}
