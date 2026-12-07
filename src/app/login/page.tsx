import { Suspense } from "react";
import { LoginForm } from "@/components/login-form";
import { LoginWindow } from "@/components/login-window";
import { AuthFields } from "@/components/screen";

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
      <LoginWindow>
        <LoginForm />
      </LoginWindow>
    </Suspense>
  );
}
