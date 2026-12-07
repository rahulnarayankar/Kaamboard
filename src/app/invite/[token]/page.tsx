import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AcceptInviteForm } from "@/components/accept-invite-form";
import { LoginWindow } from "@/components/login-window";
import { AuthFields, linkClass } from "@/components/screen";
import { getCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { readInvite } from "@/lib/invites";

export const metadata = {
  title: "Invite · Kaamboard",
};

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense
      fallback={
        <LoginWindow subtitle="Opening your invite">
          <AuthFields count={2} label="Loading invite" />
        </LoginWindow>
      }
    >
      <InvitePanel params={params} />
    </Suspense>
  );
}

async function InvitePanel({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const invite = await readInvite(getPrisma(), token);

  if (invite.state !== "open") {
    return (
      <LoginWindow subtitle={invite.message}>
        <Link className={linkClass} href="/login">
          Sign in
        </Link>
      </LoginWindow>
    );
  }

  const user = await getCurrentUser();
  const signedInAsInvitee = user?.email === invite.email;

  return (
    <LoginWindow subtitle={`Join with ${invite.email}`}>
      {invite.accountExists && !signedInAsInvitee ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm leading-6 text-slate">
            This invite is for {invite.email}. Sign in with that email to join.
          </p>
          <Link className={linkClass} href="/login">
            Sign in
          </Link>
        </div>
      ) : (
        <AcceptInviteForm token={token} mode={invite.accountExists ? "join" : "new"} />
      )}
    </LoginWindow>
  );
}
