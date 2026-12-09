import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EntryCard, EntryLayout } from "@/components/entry-layout";
import { primaryButtonBlockClass, secondaryButtonClass } from "@/components/screen";
import { getCurrentUser } from "@/lib/auth";

export default function Home() {
  return (
    <Suspense fallback={<PublicHome />}>
      <HomeGate />
    </Suspense>
  );
}

async function HomeGate() {
  await connection();
  const user = await getCurrentUser();

  if (user) {
    redirect("/dashboard");
  }

  return <PublicHome />;
}

function PublicHome() {
  return (
    <EntryLayout>
      <EntryCard
        eyebrow="Welcome"
        title="Open your workspace"
        lede="Sign in with an existing account. If nobody has signed up yet, the first account creates the workspace and becomes its owner."
      >
        <div className="flex flex-col gap-3">
          <Link className={primaryButtonBlockClass} href="/login">
            Sign in
          </Link>
          <div className="flex items-center gap-3 py-1 text-xs font-medium tracking-wide text-slate/70 uppercase">
            <span className="h-px flex-1 bg-slate/20" />
            or
            <span className="h-px flex-1 bg-slate/20" />
          </div>
          <Link className={secondaryButtonClass} href="/register">
            Create the workspace
          </Link>
        </div>
      </EntryCard>
    </EntryLayout>
  );
}
