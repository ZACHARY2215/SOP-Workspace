"use server";

import { revalidatePath } from "next/cache";
import { recordAuditEvent } from "@/lib/audit/log";
import { getVerifiedClaims } from "@/lib/auth/claims";
import { canCreateOrEditSop } from "@/lib/auth/permissions";
import {
  CACHE_TAGS,
  invalidateWorkspaceTags,
} from "@/lib/cache/workspace-cache";
import { createWorkspaceNotifications } from "@/lib/notifications/emit";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/lib/types/database";
import { uuidSchema } from "@/lib/validations/sop";
import { requestDraftChangesSchema } from "@/lib/validations/workspace-features";

async function requireOpsManager() {
  const supabase = await createClient();
  const claimsUser = await getVerifiedClaims(supabase);

  if (!claimsUser) {
    return { error: "Your session expired. Sign in again." as const };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", claimsUser.userId)
    .maybeSingle();

  const role = (profile?.role ?? "worker") as UserRole;
  if (!canCreateOrEditSop(role)) {
    return {
      error: "Only managers and CEOs can approve or manage SOP reviews." as const,
    };
  }

  return { supabase, userId: claimsUser.userId, role };
}

export async function approveDraftSopAction(
  sopId: string
): Promise<{ ok?: true; error?: string }> {
  const parsedId = uuidSchema.safeParse(sopId);
  if (!parsedId.success) return { error: "Invalid SOP identifier." };

  const auth = await requireOpsManager();
  if ("error" in auth) return { error: auth.error };

  const { supabase, userId } = auth;
  const nowIso = new Date().toISOString();

  const { data: existing, error: fetchError } = await supabase
    .from("sops")
    .select("id, title, status, created_by")
    .eq("id", parsedId.data)
    .maybeSingle();

  if (fetchError || !existing) {
    return { error: fetchError?.message ?? "Draft SOP not found." };
  }

  const { error: updateError } = await supabase
    .from("sops")
    .update({
      status: "published",
      verified_at: nowIso,
      verified_by: userId,
      updated_at: nowIso,
    })
    .eq("id", parsedId.data);

  if (updateError) {
    return { error: updateError.message };
  }

  await recordAuditEvent({
    actorId: userId,
    action: "sop.draft_approved",
    entityType: "sop",
    entityId: parsedId.data,
    summary: `Approved and published draft "${existing.title}"`,
  });

  if (existing.created_by && existing.created_by !== userId) {
    await createWorkspaceNotifications([
      {
        userId: existing.created_by,
        actorId: userId,
        type: "sop_updated",
        title: `Your SOP "${existing.title}" was published`,
        body: "Reviewed and approved in Ops Hub.",
        href: `/sops/${parsedId.data}`,
      },
    ]);
  }

  invalidateWorkspaceTags([CACHE_TAGS.sops, CACHE_TAGS.sop(parsedId.data)]);
  revalidatePath("/");
  revalidatePath("/ops");
  revalidatePath("/tracks");
  revalidatePath(`/sops/${parsedId.data}`);

  return { ok: true };
}

export async function requestDraftChangesAction(rawPayload: {
  sopId: string;
  feedback: string;
}): Promise<{ ok?: true; error?: string }> {
  const parsed = requestDraftChangesSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Enter clear feedback explaining what needs revision.",
    };
  }

  const auth = await requireOpsManager();
  if ("error" in auth) return { error: auth.error };

  const { supabase, userId } = auth;
  const { sopId, feedback } = parsed.data;

  const { data: existing, error: fetchError } = await supabase
    .from("sops")
    .select("id, title, created_by")
    .eq("id", sopId)
    .maybeSingle();

  if (fetchError || !existing) {
    return { error: fetchError?.message ?? "Draft SOP not found." };
  }

  await recordAuditEvent({
    actorId: userId,
    action: "sop.draft_changes_requested",
    entityType: "sop",
    entityId: sopId,
    summary: `Requested changes on draft "${existing.title}"`,
    metadata: { feedback },
  });

  if (existing.created_by && existing.created_by !== userId) {
    await createWorkspaceNotifications([
      {
        userId: existing.created_by,
        actorId: userId,
        type: "sop_flagged",
        title: `Updates requested on "${existing.title}"`,
        body: feedback,
        href: `/sops/${sopId}/edit`,
      },
    ]);
  }

  revalidatePath("/ops");
  return { ok: true };
}
