import { Suspense } from "react";
import { connection } from "next/server";
import { AccountFrame, AccountLoading, SignedOut } from "@/components/account-frame";
import { Avatar } from "@/components/avatar";
import { cardClass } from "@/components/screen";
import { getCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/db";
import { getPersonProfile } from "@/lib/profile";

export const metadata = {
  title: "Account · Kaamboard",
};

export default function AccountPage() {
  return (
    <Suspense fallback={<AccountLoading />}>
      <AccountPanel />
    </Suspense>
  );
}

async function AccountPanel() {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    return (
      <SignedOut
        label="Account"
        title="You are not signed in"
        lede="Sign in to see your name, email, and workspace."
      />
    );
  }

  const role = user.role === "OWNER" ? "Owner" : user.role === "MEMBER" ? "Member" : "No role";
  const profile =
    user.role && user.workspaceId && user.workspaceName
      ? (
          await getPersonProfile(
            getPrisma(),
            {
              id: user.id,
              name: user.name,
              email: user.email,
              role: user.role,
              workspaceId: user.workspaceId,
              workspaceName: user.workspaceName,
            },
            user.id,
          )
        ).profile
      : null;

  return (
    <AccountFrame nav current="account" user={{ name: user.name, email: user.email }}>
      <p className="text-sm font-medium text-slate">Account</p>
      <section className={`${cardClass} mt-4 overflow-hidden`}>
        <div className="flex items-center gap-4 border-b border-slate/15 px-5 py-6 sm:px-8">
          <Avatar name={user.name} image={profile?.image} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-2xl font-semibold tracking-tight">{user.name}</h1>
              <span className="rounded-full bg-ink px-2.5 py-1 text-xs font-medium text-white">{role}</span>
            </div>
            <p className="mt-1 truncate text-sm text-slate">{user.email}</p>
          </div>
        </div>
        <dl>
          <Detail label="Email" value={user.email} />
          <Detail label="Phone number" value={profile?.phone || "Not set"} />
          <Detail label="Extension number" value={profile?.extension || "Not set"} />
          <Detail label="Role" value={profile?.role || "Not set"} />
          <Detail label="Project manager" value={profile?.manager?.name || "Not set"} />
          <Detail label="Workspace" value={user.workspaceName ?? "No workspace"} />
          <Detail label="Workspace role" value={role} last />
        </dl>
      </section>
    </AccountFrame>
  );
}

function Detail({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  return (
    <div
      className={`grid gap-1 px-5 py-4 sm:grid-cols-[9rem_1fr] sm:items-center sm:px-8 ${last ? "" : "border-b border-slate/15"}`}
    >
      <dt className="text-sm text-slate">{label}</dt>
      <dd className="text-base font-medium break-all">{value}</dd>
    </div>
  );
}
