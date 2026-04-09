import { AuthShell } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";

export default function SignupPage() {
  return (
    <AuthShell
      title="Create your account"
      subtitle="Start tracking net worth with institutional-grade clarity."
      footer={<>ClearWorth stores data in your Supabase project — you control the keys.</>}
    >
      <SignupForm />
    </AuthShell>
  );
}
