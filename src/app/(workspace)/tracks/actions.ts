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
import {
  assignTrainingTrackSchema,
  createTrainingTrackSchema,
} from "@/lib/validations/workspace-features";

async function requireTrackManager() {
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
      error: "Only managers and CEOs can manage training tracks." as const,
    };
  }

  return { supabase, userId: claimsUser.userId };
}

export async function createTrainingTrackAction(rawPayload: {
  title: string;
  description?: string;
  sopIds: string[];
}): Promise<{ trackId?: string; error?: string }> {
  const parsed = createTrainingTrackSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Check your training track fields.",
    };
  }

  const auth = await requireTrackManager();
  if ("error" in auth) return { error: auth.error };

  const { supabase, userId } = auth;
  const { title, description, sopIds } = parsed.data;
  const uniqueSopIds = Array.from(new Set(sopIds));

  const { data: track, error: insertError } = await supabase
    .from("training_tracks")
    .insert({
      title,
      description: description?.trim() || null,
      created_by: userId,
    })
    .select("id")
    .single();

  if (insertError || !track) {
    return {
      error: insertError?.message ?? "Unable to create training track.",
    };
  }

  const itemsPayload = uniqueSopIds.map((sopId, index) => ({
    track_id: track.id,
    sop_id: sopId,
    item_order: index,
  }));

  const { error: itemsError } = await supabase
    .from("training_track_sops")
    .insert(itemsPayload);

  if (itemsError) {
    await supabase.from("training_tracks").delete().eq("id", track.id);
    return { error: itemsError.message };
  }

  await recordAuditEvent({
    actorId: userId,
    action: "training_track.created",
    entityType: "sop",
    entityId: null,
    summary: `Created training track "${title}" (${uniqueSopIds.length} SOPs)`,
  });

  invalidateWorkspaceTags([CACHE_TAGS.tracks]);
  revalidatePath("/tracks");
  return { trackId: track.id };
}

export async function deleteTrainingTrackAction(
  trackId: string
): Promise<{ ok?: true; error?: string }> {
  const parsedId = uuidSchema.safeParse(trackId);
  if (!parsedId.success) return { error: "Invalid training track ID." };

  const auth = await requireTrackManager();
  if ("error" in auth) return { error: auth.error };

  const { supabase, userId } = auth;
  const { error } = await supabase
    .from("training_tracks")
    .delete()
    .eq("id", parsedId.data);

  if (error) return { error: error.message };

  await recordAuditEvent({
    actorId: userId,
    action: "training_track.deleted",
    entityType: "sop",
    entityId: null,
    summary: "Deleted training track",
  });

  invalidateWorkspaceTags([CACHE_TAGS.tracks]);
  revalidatePath("/tracks");
  return { ok: true };
}

export async function assignTrainingTrackAction(rawPayload: {
  trackId: string;
  targetType: "role" | "user";
  targetRole?: UserRole | null;
  targetUserId?: string | null;
  dueDate?: string | null;
}): Promise<{ ok?: true; error?: string }> {
  const parsed = assignTrainingTrackSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check assignment details.",
    };
  }

  const auth = await requireTrackManager();
  if ("error" in auth) return { error: auth.error };

  const { supabase, userId } = auth;
  const { trackId, targetType, targetRole, targetUserId, dueDate } = parsed.data;

  const { data: track } = await supabase
    .from("training_tracks")
    .select("id, title")
    .eq("id", trackId)
    .maybeSingle();

  if (!track) return { error: "Training track not found." };

  if (targetType === "role" && targetRole) {
    const { data: existing } = await supabase
      .from("training_track_assignments")
      .select("id")
      .eq("track_id", trackId)
      .eq("target_role", targetRole)
      .maybeSingle();

    if (existing) {
      const { error } = await supabase
        .from("training_track_assignments")
        .update({ due_date: dueDate || null, assigned_by: userId })
        .eq("id", existing.id);
      if (error) return { error: error.message };
    } else {
      const { error } = await supabase
        .from("training_track_assignments")
        .insert({
          track_id: trackId,
          target_role: targetRole,
          target_user_id: null,
          due_date: dueDate || null,
          assigned_by: userId,
        });
      if (error) return { error: error.message };
    }

    const { data: roleMembers } = await supabase
      .from("profiles")
      .select("id")
      .eq("role", targetRole);

    if (roleMembers?.length) {
      await createWorkspaceNotifications(
        roleMembers.map((m) => ({
          userId: m.id,
          actorId: userId,
          type: "sop_updated",
          title: `New training track assigned: "${track.title}"`,
          body: dueDate ? `Due ${dueDate}` : "Open Training Tracks to start.",
          href: "/tracks",
        }))
      );
    }
  } else if (targetType === "user" && targetUserId) {
    const { data: existing } = await supabase
      .from("training_track_assignments")
      .select("id")
      .eq("track_id", trackId)
      .eq("target_user_id", targetUserId)
      .maybeSingle();

    if (existing) {
      const { error } = await supabase
        .from("training_track_assignments")
        .update({ due_date: dueDate || null, assigned_by: userId })
        .eq("id", existing.id);
      if (error) return { error: error.message };
    } else {
      const { error } = await supabase
        .from("training_track_assignments")
        .insert({
          track_id: trackId,
          target_role: null,
          target_user_id: targetUserId,
          due_date: dueDate || null,
          assigned_by: userId,
        });
      if (error) return { error: error.message };
    }

    await createWorkspaceNotifications([
      {
        userId: targetUserId,
        actorId: userId,
        type: "sop_updated",
        title: `New training track assigned: "${track.title}"`,
        body: dueDate ? `Due ${dueDate}` : "Open Training Tracks to start.",
        href: "/tracks",
      },
    ]);
  }

  await recordAuditEvent({
    actorId: userId,
    action: "training_track.assigned",
    entityType: "sop",
    entityId: null,
    summary: `Assigned training track "${track.title}"`,
    metadata: { targetType, targetRole, targetUserId, dueDate },
  });

  invalidateWorkspaceTags([CACHE_TAGS.tracks]);
  revalidatePath("/tracks");
  return { ok: true };
}

export async function removeTrackAssignmentAction(
  assignmentId: string
): Promise<{ ok?: true; error?: string }> {
  const parsedId = uuidSchema.safeParse(assignmentId);
  if (!parsedId.success) return { error: "Invalid assignment identifier." };

  const auth = await requireTrackManager();
  if ("error" in auth) return { error: auth.error };

  const { supabase } = auth;
  const { error } = await supabase
    .from("training_track_assignments")
    .delete()
    .eq("id", parsedId.data);

  if (error) return { error: error.message };

  invalidateWorkspaceTags([CACHE_TAGS.tracks]);
  revalidatePath("/tracks");
  return { ok: true };
}
