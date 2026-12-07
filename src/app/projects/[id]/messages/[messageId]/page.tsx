import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AccountFrame, PageHeading, PageLoading, SignedOut } from "@/components/account-frame";
import { LogoutButton } from "@/components/logout-button";
import { MessageComments } from "@/components/message-comments";
import { ProjectNav } from "@/components/project-nav";
import { cardClass } from "@/components/screen";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { formatWhen } from "@/lib/format";
import { getMessage } from "@/lib/messages";
import { canPostMessages } from "@/lib/permissions";

export const metadata = {
  title: "Message · Kaamboard",
};

export default function MessagePage({ params }: { params: Promise<{ id: string; messageId: string }> }) {
  return (
    <Suspense fallback={<PageLoading label="Loading message…" shape="thread" />}>
      <MessagePanel params={params} />
    </Suspense>
  );
}

async function MessagePanel({ params }: { params: Promise<{ id: string; messageId: string }> }) {
  await connection();
  const { messageId } = await params;

  let actor: Awaited<ReturnType<typeof requireCurrentUser>>;

  try {
    actor = await requireCurrentUser();
  } catch (error) {
    if (error instanceof AuthError) {
      return <SignedOut label="Message" title="You are not signed in" lede="Sign in to read this message." />;
    }

    throw error;
  }

  let result: Awaited<ReturnType<typeof getMessage>>;

  try {
    result = await getMessage(getPrisma(), actor, messageId);
  } catch (error) {
    if (error instanceof AuthError && error.status === 404) {
      return (
        <AccountFrame nav current="projects" action={<LogoutButton variant="header" />}>
          <p className="text-sm font-medium text-teal">Message</p>
          <section className={`${cardClass} mt-4 p-6 sm:p-8`}>
            <h1 className="text-2xl font-semibold tracking-tight">Message not found</h1>
            <p className="mt-2 text-base leading-7 text-slate">This message is not available to you.</p>
            <Link className="mt-6 inline-block text-sm font-medium text-slate underline decoration-teal underline-offset-4" href="/projects">
              Back to projects
            </Link>
          </section>
        </AccountFrame>
      );
    }

    throw error;
  }

  const { message } = result;

  return (
    <AccountFrame nav current="projects" action={<LogoutButton variant="header" />}>
      <PageHeading title={message.title} action={<ProjectNav projectId={result.project.id} current="messages" />} />
      <section className={`${cardClass} mt-6 p-6 sm:p-8`}>
        <p className="text-sm text-slate">
          {message.author.name}
          {" · "}
          {formatWhen(message.createdAt)}
        </p>
        {message.body ? <p className="mt-4 whitespace-pre-wrap text-base leading-7">{message.body}</p> : null}
      </section>
      <section className={`${cardClass} mt-4 p-6 sm:p-8`}>
        <h2 className="text-lg font-semibold">Comments</h2>
        <MessageComments messageId={message.id} canPost={canPostMessages(result.role)} comments={message.comments} />
      </section>
    </AccountFrame>
  );
}
