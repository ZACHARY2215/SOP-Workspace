"use server";

import type { EmailOtpType } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { activateUserProfile } from "@/lib/auth/activation";
import { getAppOrigin } from "@/lib/auth/origin";
import {
  getSignupPolicy,
  isEmailAllowedForSignup,
} from "@/lib/auth/signup-policy";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  loginSchema,
  sanitizeRedirectPath,
  setPasswordSchema,
  signupSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type SetPasswordInput,
  type SignupInput,
} from "@/lib/validations/auth";

export interface AuthActionResult {
  error?: string;
  requiresEmailConfirmation?: boolean;
  email?: string;
  sent?: boolean;
}

export async function signInAction(
  values: LoginInput & { next?: string }
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        "Supabase is not configured yet. Add your project credentials to .env.local.",
    };
  }

  const parsed = loginSchema.safeParse({
    email: values.email,
    password: values.password,
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Check your email and password and try again.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: error.message };
  }

  if (data.user?.id) {
    await activateUserProfile(data.user.id);
  }
  revalidatePath("/", "layout");
  redirect(sanitizeRedirectPath(values.next));
}

export async function signUpAction(
  values: SignupInput
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        "Supabase is not configured yet. Add your project credentials to .env.local.",
    };
  }

  const parsed = signupSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Check your account details and try again.",
    };
  }

  const policy = await getSignupPolicy();
  if (!policy.allowed) {
    return {
      error:
        "Self-signup is disabled for this workspace. Ask your CEO for an invitation.",
    };
  }

  if (!isEmailAllowedForSignup(parsed.data.email, policy)) {
    return {
      error:
        policy.mode === "domain_restricted"
          ? `Signups are restricted to: ${policy.domains.map((d) => `@${d}`).join(", ")}`
          : "Your email is not permitted to sign up.",
    };
  }

  const origin = await getAppOrigin();
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
      },
      emailRedirectTo: `${origin}/auth/accept`,
    },
  });

  if (error) {
    return { error: error.message };
  }

  if (data.session) {
    revalidatePath("/", "layout");
    redirect("/");
  }

  return {
    requiresEmailConfirmation: true,
    email: parsed.data.email,
  };
}

export async function requestPasswordResetAction(
  values: ForgotPasswordInput
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        "Supabase is not configured yet. Add your project credentials to .env.local.",
    };
  }

  const parsed = forgotPasswordSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Enter a valid email address.",
    };
  }

  const origin = await getAppOrigin();
  const supabase = await createClient();

  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/accept?type=recovery`,
  });

  // Always return neutral success to prevent email enumeration
  return {
    sent: true,
    email: parsed.data.email,
  };
}

export async function setPasswordAction(
  values: SetPasswordInput
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        "Supabase is not configured yet. Add your project credentials to .env.local.",
    };
  }

  const parsed = setPasswordSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Choose a password with at least 8 characters.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error: "Your session expired. Open the reset or invite link again.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { error: error.message };
  }

  await activateUserProfile(user.id);
  revalidatePath("/", "layout");
  redirect("/");
}

const ALLOWED_VERIFY_OTP_TYPES = new Set<EmailOtpType>([
  "invite",
  "magiclink",
  "recovery",
  "signup",
  "email",
]);

export async function verifyAuthTokenAction(input: {
  tokenHash: string;
  type: EmailOtpType;
  next?: string;
}): Promise<{ redirectTo?: string; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { error: "Workspace authentication is not configured." };
  }

  const trimmedHash = input.tokenHash.trim();
  if (!trimmedHash || trimmedHash.length < 10) {
    return {
      error:
        "This verification or invitation link is incomplete. Ask your CEO to send a fresh invitation.",
    };
  }

  if (!ALLOWED_VERIFY_OTP_TYPES.has(input.type)) {
    return {
      error: "Unsupported authentication link type.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({
    token_hash: trimmedHash,
    type: input.type,
  });

  if (error) {
    return {
      error:
        "This invitation or verification link has expired or was already used. Ask your CEO to send a fresh link.",
    };
  }

  const safeNext = sanitizeRedirectPath(input.next);
  const shouldSetPassword =
    input.type === "invite" ||
    input.type === "recovery" ||
    safeNext === "/auth/set-password";

  if (!shouldSetPassword && data.user?.id) {
    await activateUserProfile(data.user.id);
  }

  revalidatePath("/", "layout");
  return {
    redirectTo: shouldSetPassword ? "/auth/set-password" : safeNext,
  };
}

export async function signOutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/login");
}
