"use server";

import { revalidatePath } from "next/cache";
import { recordAuditEvent } from "@/lib/audit/log";
import { canCreateOrEditSop } from "@/lib/auth/permissions";
import { normalizeStepHtml, sanitizeStepHtml } from "@/lib/sops/rich-text";
import { createClient } from "@/lib/supabase/server";
import type { SopStatus, UserRole } from "@/lib/types/database";
import {
  saveSopSchema,
  toggleSopStatusSchema,
  uuidSchema,
  type SaveSopPayload,
} from "@/lib/validations/sop";

export async function saveSopAction(
  rawPayload: SaveSopPayload
): Promise<{ sopId?: string; error?: string }> {
  const parsed = saveSopSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Check your SOP fields and try again.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Your session expired. Sign in again." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const role = (profile?.role ?? "worker") as UserRole;
  if (!canCreateOrEditSop(role)) {
    return { error: "Only Managers and CEOs can create or edit SOPs." };
  }

  const { sopId, isEdit, title, categoryId, status, steps, removedImagePaths } =
    parsed.data;

  if (!isEdit) {
    const { error: insertSopError } = await supabase.from("sops").insert({
      id: sopId,
      title,
      category_id: categoryId,
      status,
      created_by: user.id,
    });

    if (insertSopError) {
      return { error: insertSopError.message };
    }

    const stepRows = steps.map((step, index) => ({
      id: step.id,
      sop_id: sopId,
      step_order: index,
      title: step.title,
      description: sanitizeStepHtml(normalizeStepHtml(step.description)) || null,
      image_path: step.imagePath ?? null,
    }));

    const { error: insertStepsError } = await supabase
      .from("sop_steps")
      .insert(stepRows);

    if (insertStepsError) {
      await supabase.from("sops").delete().eq("id", sopId);
      return { error: insertStepsError.message };
    }

    await recordAuditEvent({
      actorId: user.id,
      action: "sop.created",
      entityType: "sop",
      entityId: sopId,
      summary: `Created SOP "${title}" (${status})`,
      metadata: { status, stepCount: steps.length },
    });
  } else {
    const { data: updatedSop, error: updateSopError } = await supabase
      .from("sops")
      .update({
        title,
        category_id: categoryId,
        status,
      })
      .eq("id", sopId)
      .select("id")
      .maybeSingle();

    if (updateSopError) {
      return { error: updateSopError.message };
    }

    if (!updatedSop) {
      return { error: "SOP not found or you do not have permission to edit it." };
    }

    const { data: existingSteps } = await supabase
      .from("sop_steps")
      .select("id")
      .eq("sop_id", sopId);

    const stepRows = steps.map((step, index) => ({
      id: step.id,
      sop_id: sopId,
      step_order: index,
      title: step.title,
      description: sanitizeStepHtml(normalizeStepHtml(step.description)) || null,
      image_path: step.imagePath ?? null,
    }));

    const { error: upsertError } = await supabase
      .from("sop_steps")
      .upsert(stepRows, { onConflict: "id" });

    if (upsertError) {
      return { error: upsertError.message };
    }

    const retainedIds = new Set(steps.map((step) => step.id));
    const staleIds = (existingSteps ?? [])
      .map((row) => row.id)
      .filter((id) => !retainedIds.has(id));

    if (staleIds.length > 0) {
      const { error: deleteStaleError } = await supabase
        .from("sop_steps")
        .delete()
        .eq("sop_id", sopId)
        .in("id", staleIds);

      if (deleteStaleError) {
        return { error: deleteStaleError.message };
      }
    }

    await recordAuditEvent({
      actorId: user.id,
      action: "sop.updated",
      entityType: "sop",
      entityId: sopId,
      summary: `Updated SOP "${title}" (${status})`,
      metadata: { status, stepCount: steps.length },
    });
  }

  const safeRemovedPaths = removedImagePaths.filter(
    (path) => path.startsWith(`${sopId}/`) && !path.includes("..")
  );
  if (safeRemovedPaths.length > 0) {
    await supabase.storage.from("sop-images").remove(safeRemovedPaths);
  }

  revalidatePath("/", "layout");
  revalidatePath("/categories");
  revalidatePath(`/sops/${sopId}`);
  revalidatePath(`/sops/${sopId}/edit`);

  return { sopId };
}

export async function duplicateSopAction(
  sourceSopId: string
): Promise<{ sopId?: string; error?: string }> {
  if (!uuidSchema.safeParse(sourceSopId).success) {
    return { error: "Invalid SOP identifier." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Your session expired. Sign in again." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const role = (profile?.role ?? "worker") as UserRole;
  if (!canCreateOrEditSop(role)) {
    return { error: "Only Managers and CEOs can duplicate SOPs." };
  }

  const [{ data: sourceSop }, { data: sourceSteps }] = await Promise.all([
    supabase
      .from("sops")
      .select("id, title, category_id")
      .eq("id", sourceSopId)
      .maybeSingle(),
    supabase
      .from("sop_steps")
      .select("id, step_order, title, description, image_path")
      .eq("sop_id", sourceSopId)
      .order("step_order", { ascending: true }),
  ]);

  if (!sourceSop) {
    return { error: "Source SOP not found." };
  }

  const newSopId = crypto.randomUUID();
  const copyTitle = `${sourceSop.title} (Copy)`.slice(0, 200);

  const { error: insertSopError } = await supabase.from("sops").insert({
    id: newSopId,
    title: copyTitle,
    category_id: sourceSop.category_id,
    status: "draft",
    created_by: user.id,
  });

  if (insertSopError) {
    return { error: insertSopError.message };
  }

  const stepsToClone = sourceSteps ?? [];
  const newSteps = [];
  const copiedStoragePaths: string[] = [];

  for (let i = 0; i < stepsToClone.length; i++) {
    const srcStep = stepsToClone[i];
    const newStepId = crypto.randomUUID();
    let newImagePath: string | null = null;

    if (srcStep.image_path) {
      const ext = srcStep.image_path.split(".").pop() || "png";
      const targetPath = `${newSopId}/${newStepId}.${ext}`;
      const { error: copyError } = await supabase.storage
        .from("sop-images")
        .copy(srcStep.image_path, targetPath);

      if (!copyError) {
        newImagePath = targetPath;
        copiedStoragePaths.push(targetPath);
      }
    }

    newSteps.push({
      id: newStepId,
      sop_id: newSopId,
      step_order: i,
      title: srcStep.title,
      description: srcStep.description,
      image_path: newImagePath,
    });
  }

  if (newSteps.length > 0) {
    const { error: stepsError } = await supabase
      .from("sop_steps")
      .insert(newSteps);

    if (stepsError) {
      await supabase.from("sops").delete().eq("id", newSopId);
      if (copiedStoragePaths.length > 0) {
        await supabase.storage.from("sop-images").remove(copiedStoragePaths);
      }
      return { error: stepsError.message };
    }
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "sop.duplicated",
    entityType: "sop",
    entityId: newSopId,
    summary: `Duplicated "${sourceSop.title}" as draft`,
    metadata: { sourceSopId },
  });

  revalidatePath("/", "layout");
  revalidatePath("/categories");

  return { sopId: newSopId };
}

export async function toggleSopStatusAction(
  sopId: string,
  nextStatus: SopStatus
): Promise<{ status?: SopStatus; error?: string }> {
  const parsed = toggleSopStatusSchema.safeParse({ sopId, status: nextStatus });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid SOP status update.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Your session expired. Sign in again." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const role = (profile?.role ?? "worker") as UserRole;
  if (!canCreateOrEditSop(role)) {
    return { error: "Only Managers and CEOs can change SOP status." };
  }

  const { data: updated, error: updateError } = await supabase
    .from("sops")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.sopId)
    .select("id, title, status")
    .maybeSingle();

  if (updateError) {
    return { error: updateError.message };
  }

  if (!updated) {
    return { error: "SOP not found or you do not have permission to edit it." };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "sop.status_changed",
    entityType: "sop",
    entityId: updated.id,
    summary: `Changed "${updated.title}" to ${updated.status}`,
    metadata: { status: updated.status },
  });

  revalidatePath("/", "layout");
  revalidatePath("/categories");
  revalidatePath(`/sops/${updated.id}`);

  return { status: updated.status as SopStatus };
}
