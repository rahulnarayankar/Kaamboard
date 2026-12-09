import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { EntryCard, EntryLayout } from "@/components/entry-layout";
import { RegisterForm } from "@/components/register-form";
import { primaryButtonBlockClass } from "@/components/screen";
import { RegisterLoading } from "./register-fallback";
import { getPrisma } from "@/lib/db";
import { canRegister } from "@/lib/permissions";

export const metadata = {
  title: "Create the workspace · Kaamboard",
};

export default function RegisterPage() {
  return (
    <Suspense fallback={<RegisterLoading />}>
      <RegistrationGate />
    </Suspense>
  );
}

async function RegistrationGate() {
  await connection();
  const open = canRegister(await getPrisma().user.count());

  if (!open) {
    return (
      <EntryLayout>
        <EntryCard
          eyebrow="Welcome"
          title="Registration is closed"
          lede="This workspace already has an owner. Ask them for an invite."
        >
          <Link className={primaryButtonBlockClass} href="/login">
            Sign in
          </Link>
        </EntryCard>
      </EntryLayout>
    );
  }

  return (
    <EntryLayout>
      <EntryCard
        eyebrow="Welcome"
        title="Create the workspace"
        lede="This account owns the workspace."
      >
        <RegisterForm />
      </EntryCard>
    </EntryLayout>
  );
}
