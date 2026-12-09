import { Suspense } from "react";
import { connection } from "next/server";
import { AccountFrame, PageHeading, PageLoading, SignedOut } from "@/components/account-frame";
import { InviteForm } from "@/components/invite-form";
import { TeamForm, TeamList } from "@/components/team-form";
import { ResetLinkButton } from "@/components/reset-link-button";
import { cardClass } from "@/components/screen";
import { requireCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { AuthError } from "@/lib/errors";
import { listInvites } from "@/lib/invites";
import { canInvite } from "@/lib/permissions";
import { listTeams } from "@/lib/teams";
import { listWorkspaceMembers } from "@/lib/workspace";

export const metadata = {
  title: "People · Kaamboard",
};

export default function PeoplePage() {
  return (
    <Suspense fallback={<PageLoading label="Loading people…" current="people" shape="people" />}>
      <PeoplePanel />
    </Suspense>
  );
}

async function PeoplePanel() {
  await connection();

  let actor: Awaited<ReturnType<typeof requireCurrentUser>>;

  try {
    actor = await requireCurrentUser();
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <SignedOut
          label="People"
          title="You are not signed in"
          lede="Sign in to see the people in your workspace."
        />
      );
    }

    throw error;
  }

  const db = getPrisma();
  const members = await listWorkspaceMembers(db, actor);
  const teams = await listTeams(db, actor);
  const owner = canInvite(actor.role);
  const invites = owner ? await listInvites(db, actor) : [];
  const others = members.filter((member) => member.id !== actor.id);

  return (
    <AccountFrame nav current="people" user={{ name: actor.name, email: actor.email }}>
      <PageHeading title={actor.workspaceName} />
      <section className={`${cardClass} mt-6 p-6 sm:p-8`}>
        <h2 className="text-lg font-semibold">Create a team</h2>
        <p className="mt-2 text-sm leading-6 text-slate">
          Group people who work together. You are included on every team you create.
        </p>
        <TeamForm people={others} />
      </section>
      <section className="mt-8">
        <h2 className="text-lg font-semibold text-ink">Teams</h2>
        <TeamList teams={teams} />
      </section>
      {owner ? (
        <section className={`${cardClass} mt-6 p-6 sm:p-8`}>
          <h2 className="text-lg font-semibold">Invite someone</h2>
          <p className="mt-2 text-sm leading-6 text-slate">
            Create a link they can open. Kaamboard does not send email.
          </p>
          <InviteForm />
        </section>
      ) : (
        <p className="mt-4 text-base text-slate">Only the workspace owner can invite people.</p>
      )}
      <section className="mt-8">
        <h2 className="text-lg font-semibold text-ink">Members</h2>
        {members.length === 0 ? (
          <p className="mt-3 text-slate">No members yet.</p>
        ) : (
          <ul className={`${cardClass} mt-3 divide-y divide-slate/15`}>
            {members.map((member) => (
              <li
                key={member.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    {member.name}{" "}
                    <span className="text-sm font-normal text-slate">
                      {member.role === "OWNER" ? "Owner" : "Member"}
                    </span>
                  </p>
                  <p className="truncate text-sm text-slate">{member.email}</p>
                </div>
                {owner ? <ResetLinkButton userId={member.id} /> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
      {owner ? (
        <section className="mt-8">
          <h2 className="text-lg font-semibold text-ink">Invites</h2>
          {invites.length === 0 ? (
            <p className="mt-3 text-slate">No invites waiting.</p>
          ) : (
            <ul className={`${cardClass} mt-3 divide-y divide-slate/15`}>
              {invites.map((invite) => (
                <li key={invite.id} className="flex items-center justify-between gap-4 px-5 py-4">
                  <p className="min-w-0 truncate font-medium">{invite.email}</p>
                  <p className="shrink-0 text-sm text-slate">
                    {invite.expired ? "Expired" : `Expires ${formatDate(invite.expiresAt)}`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </AccountFrame>
  );
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(date);
}
