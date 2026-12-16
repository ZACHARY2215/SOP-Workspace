import { revalidatePath } from "next/cache";
import {
  CACHE_TAGS,
  invalidateWorkspaceTags,
} from "@/lib/cache/workspace-cache";
import {
  createAdminClient,
  isServiceRoleConfigured,
} from "@/lib/supabase/admin";

/**
 * Promotes a profile to 'active' only after onboarding (password setup or
 * verified sign-in) has genuinely completed inside the application.
 */
export async function activateUserProfile(userId: string): Promise<void> {
  if (!userId) return;

  if (isServiceRoleConfigured()) {
    const admin = createAdminClient();
    await admin
      .from("profiles")
      .update({
        account_status: "active",
        activated_at: new Date().toISOString(),
      })
      .eq("id", userId)
      .neq("account_status", "active");
  }

  invalidateWorkspaceTags([CACHE_TAGS.teamCount]);
  revalidatePath("/team");
}
