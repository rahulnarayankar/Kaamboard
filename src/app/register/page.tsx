import { Suspense } from "react";
import { connection } from "next/server";
import { RegisterForm } from "@/components/register-form";
import { LoadingState, Screen, linkClass } from "@/components/screen";
import { getPrisma } from "@/lib/db";
import { canRegister } from "@/lib/permissions";

export const metadata = {
  title: "Create the workspace · Kaamboard",
};

export default function RegisterPage() {
  return (
    <Suspense fallback={<LoadingState title="Create the workspace" />}>
      <RegistrationGate />
    </Suspense>
  );
}

async function RegistrationGate() {
  await connection();
  const open = canRegister(await getPrisma().user.count());

  if (!open) {
    return (
      <Screen
        title="Registration is closed"
        lede="This workspace already has an owner. Ask them for an invite when that step is ready."
      >
        <a className={linkClass} href="/login">
          Sign in
        </a>
      </Screen>
    );
  }

  return (
    <Screen title="Create the workspace" lede="This account owns the workspace.">
      <RegisterForm />
    </Screen>
  );
}
