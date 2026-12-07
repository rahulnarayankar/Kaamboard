import { LoginWindow } from "@/components/login-window";
import { AuthFields } from "@/components/screen";

export default function Loading() {
  return (
    <LoginWindow subtitle="Opening your reset link">
      <AuthFields count={1} label="Loading password reset" />
    </LoginWindow>
  );
}
