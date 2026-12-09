import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LoginForm } from "@/components/login-form";
import { LoginWindow } from "@/components/login-window";
import { AuthFields } from "@/components/screen";
import { getCurrentUser, safeNextPath } from "@/lib/auth";

export const metadata = {
  title: "Sign in · Kaamboard",
};

export default function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <Suspense
      fallback={
        <LoginWindow>
          <AuthFields count={2} label="Loading sign in" />
        </LoginWindow>
      }
    >
      <LoginGate searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginGate({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  await connection();
  const query = await searchParams;
  const next = safeNextPath(query.next);

  if (await getCurrentUser()) {
    redirect(next);
  }

  return (
    <LoginWindow>
      <LoginForm next={next} />
    </LoginWindow>
  );
}
