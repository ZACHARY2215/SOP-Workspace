"use server";

import { revalidatePath } from "next/cache";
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

  // Keep auth user metadata in sync best-effort
  await supabase.auth.updateUser({
    data: { full_name: parsed.data.fullName },
  });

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
        "Choose a password with at least 8 characters.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Your session expired. Sign in again." };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { error: error.message };
  }

  return {};
}
