import { LoginWindow } from "@/components/login-window";
import { AuthFields } from "@/components/screen";

export default function Loading() {
  return (
    <LoginWindow>
      <AuthFields count={2} label="Loading sign in" />
    </LoginWindow>
  );
}
