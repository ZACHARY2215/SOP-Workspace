"use server";

import { revalidatePath } from "next/cache";
import { recordAuditEvent } from "@/lib/audit/log";
import { getVerifiedClaims } from "@/lib/auth/claims";
import { canCreateOrEditSop } from "@/lib/auth/permissions";
import {
  CACHE_TAGS,
  invalidateWorkspaceTags,
} from "@/lib/cache/workspace-cache";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/lib/types/database";
import { uuidSchema } from "@/lib/validations/sop";
import {
  completeSopRunSchema,
  startSopRunSchema,
  updateRunStepSchema,
} from "@/lib/validations/workspace-features";

async function getRunSession() {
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

  return {
    supabase,
    userId: claimsUser.userId,
    role: (profile?.role ?? "worker") as UserRole,
  };
}

export async function startSopRunAction(rawPayload: {
  sopId: string;
  runLabel: string;
}): Promise<{ runId?: string; error?: string }> {
  const parsed = startSopRunSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Enter a label to start this run.",
    };
  }

  const auth = await getRunSession();
  if ("error" in auth) return { error: auth.error };

  const { supabase, userId } = auth;
  const { sopId, runLabel } = parsed.data;

  const { data: sop, error: sopError } = await supabase
    .from("sops")
    .select("id, title, status, current_version, sop_steps(id, step_order, title)")
    .eq("id", sopId)
    .maybeSingle();

  if (sopError || !sop) {
    return { error: sopError?.message ?? "SOP not found." };
  }

  if (sop.status !== "published") {
    return { error: "Only published SOPs can be executed as tracked runs." };
  }

  const orderedSteps = (
    (sop.sop_steps as { id: string; step_order: number; title: string }[] | null) ??
    []
  )
    .slice()
    .sort((a, b) => a.step_order - b.step_order);

  const { data: run, error: runInsertError } = await supabase
    .from("sop_runs")
    .insert({
      sop_id: sop.id,
      sop_version: sop.current_version ?? 1,
      sop_title_snapshot: sop.title,
      run_label: runLabel,
      started_by: userId,
      status: "in_progress",
      total_steps: orderedSteps.length,
      completed_steps: 0,
    })
    .select("id")
    .single();

  if (runInsertError || !run) {
    return {
      error: runInsertError?.message ?? "Unable to start SOP run.",
    };
  }

  if (orderedSteps.length > 0) {
    const { error: stepsInsertError } = await supabase
      .from("sop_run_steps")
      .insert(
        orderedSteps.map((step, index) => ({
          run_id: run.id,
          step_id: step.id,
          step_order: index,
          step_title_snapshot: step.title,
          is_completed: false,
        }))
      );

    if (stepsInsertError) {
      await supabase.from("sop_runs").delete().eq("id", run.id);
      return { error: stepsInsertError.message };
    }
  }

  await recordAuditEvent({
    actorId: userId,
    action: "sop_run.started",
    entityType: "sop",
    entityId: sop.id,
    summary: `Started run "${runLabel}" for "${sop.title}"`,
    metadata: { runId: run.id, runLabel },
  });

  invalidateWorkspaceTags([CACHE_TAGS.runs]);
  revalidatePath("/runs");
  return { runId: run.id };
}

export async function updateRunStepAction(rawPayload: {
  runId: string;
  runStepId: string;
  isCompleted?: boolean;
  note?: string | null;
}): Promise<{ completedSteps?: number; error?: string }> {
  const parsed = updateRunStepSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Unable to update run step.",
    };
  }

  const auth = await getRunSession();
  if ("error" in auth) return { error: auth.error };

  const { supabase, userId, role } = auth;
  const { runId, runStepId, isCompleted, note } = parsed.data;

  const { data: run } = await supabase
    .from("sop_runs")
    .select("id, started_by, status")
    .eq("id", runId)
    .maybeSingle();

  if (!run) return { error: "Run not found." };
  if (run.started_by !== userId && !canCreateOrEditSop(role)) {
    return { error: "You do not have permission to modify this run." };
  }
  if (run.status === "completed") {
    return { error: "This SOP run is already signed off and locked." };
  }

  const updatePayload: {
    is_completed?: boolean;
    completed_at?: string | null;
    note?: string | null;
  } = {};

  if (typeof isCompleted === "boolean") {
    updatePayload.is_completed = isCompleted;
    updatePayload.completed_at = isCompleted ? new Date().toISOString() : null;
  }
  if (note !== undefined) {
    updatePayload.note = note?.trim() || null;
  }

  const { error: stepUpdateError } = await supabase
    .from("sop_run_steps")
    .update(updatePayload)
    .eq("id", runStepId)
    .eq("run_id", runId);

  if (stepUpdateError) return { error: stepUpdateError.message };

  const { count: doneCount } = await supabase
    .from("sop_run_steps")
    .select("*", { count: "exact", head: true })
    .eq("run_id", runId)
    .eq("is_completed", true);

  const completedSteps = doneCount ?? 0;

  await supabase
    .from("sop_runs")
    .update({
      completed_steps: completedSteps,
      updated_at: new Date().toISOString(),
    })
    .eq("id", runId);

  revalidatePath("/runs");
  revalidatePath(`/runs/${runId}`);
  return { completedSteps };
}

export async function completeSopRunAction(rawPayload: {
  runId: string;
  signoffName: string;
}): Promise<{ completedAt?: string; error?: string }> {
  const parsed = completeSopRunSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Enter your name to sign off.",
    };
  }

  const auth = await getRunSession();
  if ("error" in auth) return { error: auth.error };

  const { supabase, userId, role } = auth;
  const { runId, signoffName } = parsed.data;

  const { data: run } = await supabase
    .from("sop_runs")
    .select("id, sop_id, sop_title_snapshot, run_label, started_by, status, total_steps")
    .eq("id", runId)
    .maybeSingle();

  if (!run) return { error: "Run not found." };
  if (run.started_by !== userId && !canCreateOrEditSop(role)) {
    return { error: "You do not have permission to sign off this run." };
  }
  if (run.status === "completed") {
    return { error: "This run is already completed." };
  }

  const { count: remainingIncomplete } = await supabase
    .from("sop_run_steps")
    .select("*", { count: "exact", head: true })
    .eq("run_id", runId)
    .eq("is_completed", false);

  if ((remainingIncomplete ?? 0) > 0) {
    return {
      error: `Check off all steps first (${remainingIncomplete} step${remainingIncomplete === 1 ? "" : "s"} remaining).`,
    };
  }

  const completedAt = new Date().toISOString();
  const { error: completeError } = await supabase
    .from("sop_runs")
    .update({
      status: "completed",
      completed_steps: run.total_steps,
      signoff_name: signoffName,
      completed_at: completedAt,
      updated_at: completedAt,
    })
    .eq("id", runId);

  if (completeError) return { error: completeError.message };

  await recordAuditEvent({
    actorId: userId,
    action: "sop_run.completed",
    entityType: "sop",
    entityId: run.sop_id,
    summary: `${signoffName} signed off run "${run.run_label}" (${run.sop_title_snapshot})`,
    metadata: { runId, signoffName },
  });

  invalidateWorkspaceTags([CACHE_TAGS.runs]);
  revalidatePath("/runs");
  revalidatePath(`/runs/${runId}`);
  return { completedAt };
}

export async function deleteSopRunAction(
  runId: string
): Promise<{ ok?: true; error?: string }> {
  const parsedId = uuidSchema.safeParse(runId);
  if (!parsedId.success) return { error: "Invalid run ID." };

  const auth = await getRunSession();
  if ("error" in auth) return { error: auth.error };

  const { supabase, userId, role } = auth;
  const { data: run } = await supabase
    .from("sop_runs")
    .select("id, started_by, status")
    .eq("id", parsedId.data)
    .maybeSingle();

  if (!run) return { error: "Run not found." };

  const canDelete =
    canCreateOrEditSop(role) ||
    (run.started_by === userId && run.status === "in_progress");

  if (!canDelete) {
    return {
      error: "Completed runs are archived execution logs; only Managers or CEOs can remove them.",
    };
  }

  const { error } = await supabase
    .from("sop_runs")
    .delete()
    .eq("id", parsedId.data);

  if (error) return { error: error.message };

  invalidateWorkspaceTags([CACHE_TAGS.runs]);
  revalidatePath("/runs");
  return { ok: true };
}
