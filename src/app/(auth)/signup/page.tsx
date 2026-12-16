import { SignupForm } from "@/components/auth/signup-form";
import { getSignupPolicy } from "@/lib/auth/signup-policy";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export default async function SignupPage() {
  const signupPolicy = await getSignupPolicy();

  return (
    <SignupForm
      supabaseConfigured={isSupabaseConfigured()}
      signupPolicy={signupPolicy}
    />
  );
}
