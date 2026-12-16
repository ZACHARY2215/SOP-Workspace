"use server";

import { revalidatePath } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { recordAuditEvent } from "@/lib/audit/log";
import {
  CACHE_TAGS,
  invalidateWorkspaceTags,
} from "@/lib/cache/workspace-cache";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import {
  changePasswordSchema,
  updateProfileSchema,
  type ChangePasswordInput,
  type UpdateProfileInput,
} from "@/lib/validations/account";

export async function updateProfileAction(
  values: UpdateProfileInput
): Promise<{ error?: string }> {
  const parsed = updateProfileSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Enter a valid display name.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Your session expired. Sign in again." };
  }

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName })
    .eq("id", user.id);

  if (updateError) {
    return { error: updateError.message };
  }

  await Promise.all([
    supabase.auth.updateUser({
      data: { full_name: parsed.data.fullName },
    }),
    recordAuditEvent({
      actorId: user.id,
      action: "account.profile_updated",
      entityType: "account",
      entityId: user.id,
      summary: `Updated profile name to "${parsed.data.fullName}"`,
    }),
  ]);

  invalidateWorkspaceTags([CACHE_TAGS.sops, CACHE_TAGS.teamCount]);
  revalidatePath("/", "layout");
  revalidatePath("/account");
  revalidatePath("/team");
  return {};
}

export async function updateAvatarPathAction(
  avatarPath: string | null
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Your session expired. Sign in again." };
  }

  if (
    avatarPath !== null &&
    (!avatarPath.startsWith(`${user.id}/`) || avatarPath.includes(".."))
  ) {
    return { error: "Invalid avatar path." };
  }

  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  const previousPath = existingProfile?.avatar_url ?? null;

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ avatar_url: avatarPath })
    .eq("id", user.id);

  if (updateError) {
    return { error: updateError.message };
  }

  if (
    previousPath &&
    !previousPath.startsWith("http") &&
    previousPath !== avatarPath
  ) {
    await supabase.storage.from("avatars").remove([previousPath]);
  }

  revalidatePath("/", "layout");
  revalidatePath("/account");
  revalidatePath("/team");
  return {};
}

export async function changePasswordAction(
  values: ChangePasswordInput
): Promise<{ error?: string }> {
  const parsed = changePasswordSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Check your current and new password.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return { error: "Your session expired. Sign in again." };
  }

  // Verify the current password using a non-persisting client so SSR cookies stay untouched
  const { url, anonKey } = getSupabaseEnv();
  const verifyClient = createSupabaseClient(url, anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const { error: verifyError } = await verifyClient.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.currentPassword,
  });

  if (verifyError) {
    return { error: "Current password is incorrect." };
  }

  const { error: updateError } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
  });

  if (updateError) {
    return { error: updateError.message };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "account.password_changed",
    entityType: "account",
    entityId: user.id,
    summary: "Changed account password",
  });

  return {};
}

export async function signOutOtherSessionsAction(): Promise<{
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Your session expired. Sign in again." };
  }

  const { error } = await supabase.auth.signOut({ scope: "others" });
  if (error) {
    return { error: error.message };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "account.sessions_revoked",
    entityType: "account",
    entityId: user.id,
    summary: "Signed out all other active sessions",
  });

  return {};
}
