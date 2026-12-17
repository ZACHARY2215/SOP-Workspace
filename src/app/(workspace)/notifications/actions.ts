"use server";

import { getVerifiedClaims } from "@/lib/auth/claims";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validations/sop";

export async function markNotificationReadAction(
  notificationId: string
): Promise<{ error?: string }> {
  if (!uuidSchema.safeParse(notificationId).success) {
    return { error: "Invalid notification identifier." };
  }

  const supabase = await createClient();
  const claimsUser = await getVerifiedClaims(supabase);

  if (!claimsUser) {
    return { error: "Your session expired." };
  }

  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("id", notificationId)
    .eq("user_id", claimsUser.userId);

  if (error) return { error: error.message };
  return {};
}

export async function markAllNotificationsReadAction(): Promise<{
  error?: string;
}> {
  const supabase = await createClient();
  const claimsUser = await getVerifiedClaims(supabase);

  if (!claimsUser) {
    return { error: "Your session expired." };
  }

  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", claimsUser.userId)
    .eq("is_read", false);

  if (error) return { error: error.message };
  return {};
}
