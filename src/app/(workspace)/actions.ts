"use server";

import { revalidatePath } from "next/cache";
import { recordAuditEvent } from "@/lib/audit/log";
import { canDeleteSop } from "@/lib/auth/permissions";
import {
  CACHE_TAGS,
  invalidateWorkspaceTags,
} from "@/lib/cache/workspace-cache";
import { createClient } from "@/lib/supabase/server";
import type { SopStatus, UserRole } from "@/lib/types/database";

export async function deleteSopAction(
  sopId: string
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Your session expired. Sign in again." };
  }

  const [{ data: profile }, { data: sop }, { data: steps }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("sops")
        .select("id, title, status, created_by")
        .eq("id", sopId)
        .maybeSingle(),
      supabase
        .from("sop_steps")
        .select("image_path")
        .eq("sop_id", sopId),
    ]);

  if (!sop) {
    return { error: "SOP not found or already deleted." };
  }

  const role = (profile?.role ?? "worker") as UserRole;
  if (!canDeleteSop(role, sop.created_by, user.id, sop.status as SopStatus)) {
    return { error: "You do not have permission to delete this SOP." };
  }

  const { error: deleteError } = await supabase
    .from("sops")
    .delete()
    .eq("id", sopId);

  if (deleteError) {
    return { error: deleteError.message };
  }

  const imagePaths = (steps ?? [])
    .map((step) => step.image_path)
    .filter((path): path is string => Boolean(path));

  await Promise.all([
    imagePaths.length > 0
      ? supabase.storage.from("sop-images").remove(imagePaths)
      : Promise.resolve(),
    recordAuditEvent({
      actorId: user.id,
      action: "sop.deleted",
      entityType: "sop",
      entityId: sopId,
      summary: `Deleted SOP "${sop.title}"`,
    }),
  ]);

  invalidateWorkspaceTags([
    CACHE_TAGS.sops,
    CACHE_TAGS.categories,
    CACHE_TAGS.flags,
    CACHE_TAGS.acks,
    CACHE_TAGS.sop(sopId),
  ]);
  revalidatePath("/", "layout");
  revalidatePath("/categories");
  return {};
}
