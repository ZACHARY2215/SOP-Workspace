"use server";

import { revalidatePath } from "next/cache";
import { canCreateOrEditSop } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/lib/types/database";
import { saveSopSchema, type SaveSopPayload } from "@/lib/validations/sop";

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
      description: step.description || null,
      image_path: step.imagePath ?? null,
    }));

    const { error: insertStepsError } = await supabase
      .from("sop_steps")
      .insert(stepRows);

    if (insertStepsError) {
      // Roll back orphaned SOP header if step insertion fails
      await supabase.from("sops").delete().eq("id", sopId);
      return { error: insertStepsError.message };
    }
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
      description: step.description || null,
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
  }

  // Clean up any replaced or removed images belonging strictly to this SOP
  const safeRemovedPaths = removedImagePaths.filter(
    (path) => path.startsWith(`${sopId}/`) && !path.includes("..")
  );
  if (safeRemovedPaths.length > 0) {
    await supabase.storage.from("sop-images").remove(safeRemovedPaths);
  }

  revalidatePath("/");
  revalidatePath("/categories");
  revalidatePath(`/sops/${sopId}`);
  revalidatePath(`/sops/${sopId}/edit`);

  return { sopId };
}
