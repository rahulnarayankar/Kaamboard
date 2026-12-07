import { LoginWindow } from "@/components/login-window";
import { AuthFields } from "@/components/screen";

export default function Loading() {
  return (
    <LoginWindow subtitle="Opening your invite">
      <AuthFields count={2} label="Loading invite" />
    </LoginWindow>
  );
}
