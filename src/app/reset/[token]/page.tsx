import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { LoginWindow } from "@/components/login-window";
import { ResetPasswordForm } from "@/components/reset-password-form";
import { AuthFields, linkClass } from "@/components/screen";
import { getPrisma } from "@/lib/db";
import { readPasswordReset } from "@/lib/password-resets";

export const metadata = {
  title: "Reset password · Kaamboard",
};

export default function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense
      fallback={
        <LoginWindow subtitle="Opening your reset link">
          <AuthFields count={1} label="Loading password reset" />
        </LoginWindow>
      }
    >
      <ResetPanel params={params} />
    </Suspense>
  );
}

async function ResetPanel({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const reset = await readPasswordReset(getPrisma(), token);

  if (reset.state !== "open") {
    return (
      <LoginWindow subtitle={reset.message}>
        <Link className={linkClass} href="/login">
          Sign in
        </Link>
      </LoginWindow>
    );
  }

  return (
    <LoginWindow subtitle="Choose a new password">
      <ResetPasswordForm token={token} />
    </LoginWindow>
  );
}
