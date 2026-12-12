import { Suspense } from "react";
import { connection } from "next/server";
import { AccountLoading } from "@/components/account-frame";
import { Avatar } from "@/components/avatar";
import { PresencePicker } from "@/components/presence-picker";
import { cardClass } from "@/components/screen";
import { requireCurrentUser } from "@/lib/auth";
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
  const user = await requireCurrentUser();

  const role = user.role === "OWNER" ? "Owner" : "Member";
  const profile = (await getPersonProfile(getPrisma(), user, user.id)).profile;

  return (
    <>
      <p className="text-sm font-medium text-slate">Account</p>
      <section className={`${cardClass} mt-4 overflow-hidden`}>
        <div className="flex items-center gap-4 border-b border-slate/15 px-5 py-6 sm:px-8">
          <Avatar name={user.name} image={profile?.image} size="lg" presence={profile?.presenceStatus} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-2xl font-semibold tracking-tight">{user.name}</h1>
              <span className="rounded-full bg-ink px-2.5 py-1 text-xs font-medium text-white">{role}</span>
            </div>
            <p className="mt-1 truncate text-sm text-slate">{user.email}</p>
          </div>
        </div>
        <div className="border-b border-slate/15 px-5 py-5 sm:px-8">
          <PresencePicker
            value={profile.presenceStatus}
            profile={{
              jobTitle: profile.role,
              phone: profile.phone,
              extension: profile.extension,
              managerId: profile.manager?.id ?? "",
              messageTone: profile.messageTone || "chime",
            }}
          />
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
    </>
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
