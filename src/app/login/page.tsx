import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LoginForm } from "@/components/login-form";
import { LoginWindow } from "@/components/login-window";
import { AuthFields } from "@/components/screen";
import { getCurrentUser } from "@/lib/auth";

export const metadata = {
  title: "Sign in · Kaamboard",
};

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <LoginWindow>
          <AuthFields count={2} label="Loading sign in" />
        </LoginWindow>
      }
    >
      <LoginGate />
    </Suspense>
  );
}

async function LoginGate() {
  await connection();

  if (await getCurrentUser()) {
    redirect("/dashboard");
  }

  return (
    <LoginWindow>
      <LoginForm />
    </LoginWindow>
  );
}
