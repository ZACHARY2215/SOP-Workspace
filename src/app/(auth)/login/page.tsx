import { LoginForm } from "@/components/auth/login-form";
import { isSupabaseConfigured } from "@/lib/supabase/env";

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

function mapErrorCode(errorCode?: string): string | undefined {
  if (!errorCode) return undefined;
  if (errorCode === "auth_callback_failed") {
    return "Your sign-in link expired or is invalid. Try signing in again.";
  }
  return undefined;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  return (
    <LoginForm
      nextPath={params.next}
      initialError={mapErrorCode(params.error)}
      supabaseConfigured={isSupabaseConfigured()}
    />
  );
}
