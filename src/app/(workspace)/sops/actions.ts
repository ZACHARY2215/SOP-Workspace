"use server";

import { revalidatePath } from "next/cache";
import { recordAuditEvent } from "@/lib/audit/log";
import { getVerifiedClaims } from "@/lib/auth/claims";
import {
  canAuthorDraftSop,
  canCreateOrEditSop,
  canEditSopRecord,
  canPublishSop,
} from "@/lib/auth/permissions";
import {
  CACHE_TAGS,
  getCachedPublishedSopCorpus,
  invalidateWorkspaceTags,
} from "@/lib/cache/workspace-cache";
import { createWorkspaceNotifications } from "@/lib/notifications/emit";
import {
  askWorkspaceAiWithGemini,
  detectStepSpotlightWithGemini,
  generateQuizFromSopWithGemini,
  generateSopProposalWithGemini,
  generateStepVisualSvgWithGemini,
  type AskWorkspaceAiResult,
  type GeneratedQuizItem,
  type GeneratedSopProposal,
} from "@/lib/sops/ai-generator";
import { normalizeStepHtml, sanitizeStepHtml } from "@/lib/sops/rich-text";
import type { VisualBlueprintId } from "@/lib/sops/platform-blueprints";
import {
  createAdminClient,
  isServiceRoleConfigured,
} from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type {
  SopStatus,
  SopVersionStepSnapshot,
  StepCalloutBox,
  UserRole,
} from "@/lib/types/database";
import {
  acknowledgeSopSchema,
  flagSopStepSchema,
  generateAiQuizSchema,
  generateAiSopSchema,
  resolveSopFlagSchema,
  restoreSopVersionSchema,
  saveSopSchema,
  submitQuizAttemptSchema,
  toggleSopBookmarkSchema,
  toggleSopPinSchema,
  toggleSopStatusSchema,
  uuidSchema,
  verifySopSchema,
  type FlagSopStepPayload,
  type SaveSopPayload,
} from "@/lib/validations/sop";
import {
  askWorkspaceAiSchema,
  autoSpotlightStepSchema,
  generateStepVisualSchema,
} from "@/lib/validations/workspace-features";

async function getAuthorizedSession() {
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

  const auth = await getAuthorizedSession();
  if ("error" in auth) return { error: auth.error };

  if (!canAuthorDraftSop(auth.role)) {
    return { error: "You do not have permission to author SOPs." };
  }

  const { supabase, userId, role } = auth;
  const {
    sopId,
    isEdit,
    title,
    categoryId,
    status,
    changeNote,
    steps,
    quizQuestions,
  } = parsed.data;

  // Workers can create & submit Drafts for Manager/CEO approval; never publish directly
  const effectiveStatus: SopStatus = canPublishSop(role) ? status : "draft";

  const sanitizedSteps = steps.map((step, index) => ({
    id: step.id,
    sop_id: sopId,
    step_order: index,
    title: step.title,
    description: sanitizeStepHtml(normalizeStepHtml(step.description)) || null,
    image_path: step.imagePath ?? null,
    image_hint: step.imageHint?.trim() || null,
    narration_script: step.narrationScript?.trim() || null,
    callout_box: step.calloutBox ?? null,
  }));

  const snapshotPayload: SopVersionStepSnapshot[] = sanitizedSteps.map(
    (step) => ({
      id: step.id,
      step_order: step.step_order,
      title: step.title,
      description: step.description,
      image_path: step.image_path,
      image_hint: step.image_hint,
      narration_script: step.narration_script,
      callout_box: step.callout_box,
    })
  );

  const quizRowsPayload = quizQuestions.map((q, index) => ({
    id: q.id,
    sop_id: sopId,
    question_order: index,
    question: q.question.trim(),
    options: q.options.map((o) => o.trim()),
    correct_index: Math.min(q.correctIndex, Math.max(0, q.options.length - 1)),
    explanation: q.explanation?.trim() || null,
  }));

  const syncQuizQuestions = async () => {
    await supabase.from("sop_quiz_questions").delete().eq("sop_id", sopId);
    if (quizRowsPayload.length > 0) {
      await supabase.from("sop_quiz_questions").insert(quizRowsPayload);
    }
  };

  if (!isEdit) {
    const { error: insertSopError } = await supabase.from("sops").insert({
      id: sopId,
      title,
      category_id: categoryId,
      status: effectiveStatus,
      created_by: userId,
      current_version: 1,
    });

    if (insertSopError) {
      return { error: insertSopError.message };
    }

    const { error: insertStepsError } = await supabase
      .from("sop_steps")
      .insert(sanitizedSteps);

    if (insertStepsError) {
      await supabase.from("sops").delete().eq("id", sopId);
      return { error: insertStepsError.message };
    }

    await Promise.all([
      syncQuizQuestions(),
      supabase.from("sop_versions").insert({
        sop_id: sopId,
        version_number: 1,
        title,
        category_id: categoryId,
        status: effectiveStatus,
        steps_snapshot: snapshotPayload,
        created_by: userId,
        change_note:
          changeNote ||
          (role === "worker" ? "Worker draft submission" : "Initial version"),
      }),
      recordAuditEvent({
        actorId: userId,
        action: "sop.created",
        entityType: "sop",
        entityId: sopId,
        summary: `Created SOP "${title}" (${effectiveStatus})`,
        metadata: {
          status: effectiveStatus,
          version: 1,
          stepCount: steps.length,
          quizCount: quizRowsPayload.length,
        },
      }),
    ]);

    // Notify Managers & CEO when a Worker submits a Draft proposal
    if (role === "worker") {
      const readerClient = isServiceRoleConfigured()
        ? createAdminClient()
        : supabase;
      const [{ data: managers }, { data: authorProfile }] = await Promise.all([
        readerClient
          .from("profiles")
          .select("id")
          .in("role", ["manager", "ceo"])
          .eq("account_status", "active")
          .neq("id", userId),
        supabase
          .from("profiles")
          .select("full_name, email")
          .eq("id", userId)
          .maybeSingle(),
      ]);

      const authorName =
        authorProfile?.full_name?.trim() ||
        authorProfile?.email?.trim() ||
        "A teammate";

      if (managers && managers.length > 0) {
        await createWorkspaceNotifications(
          managers.map((m) => ({
            userId: m.id,
            actorId: userId,
            type: "sop_updated",
            title: `New SOP draft submitted by ${authorName}`,
            body: `Review "${title}" and publish when ready.`,
            href: `/sops/${sopId}`,
          }))
        );
      }
    }
  } else {
    const [{ data: currentSop }, { data: existingSteps }] = await Promise.all([
      supabase
        .from("sops")
        .select("id, status, created_by, current_version")
        .eq("id", sopId)
        .maybeSingle(),
      supabase.from("sop_steps").select("id").eq("sop_id", sopId),
    ]);

    if (
      !currentSop ||
      !canEditSopRecord(
        role,
        currentSop.status as SopStatus,
        currentSop.created_by,
        userId
      )
    ) {
      return {
        error: "SOP not found or you do not have permission to edit it.",
      };
    }

    const nextVersion = (currentSop.current_version ?? 1) + 1;

    const { error: updateSopError } = await supabase
      .from("sops")
      .update({
        title,
        category_id: categoryId,
        status: effectiveStatus,
        current_version: nextVersion,
      })
      .eq("id", sopId);

    if (updateSopError) {
      return { error: updateSopError.message };
    }

    const { error: upsertError } = await supabase
      .from("sop_steps")
      .upsert(sanitizedSteps, { onConflict: "id" });

    if (upsertError) {
      return { error: upsertError.message };
    }

    const retainedIds = new Set(steps.map((step) => step.id));
    const staleIds = (existingSteps ?? [])
      .map((row) => row.id)
      .filter((id) => !retainedIds.has(id));

    const [{ data: priorAcks }] = await Promise.all([
      effectiveStatus === "published"
        ? supabase
            .from("sop_acknowledgments")
            .select("user_id")
            .eq("sop_id", sopId)
            .neq("user_id", userId)
        : Promise.resolve({ data: null }),
      staleIds.length > 0
        ? supabase
            .from("sop_steps")
            .delete()
            .eq("sop_id", sopId)
            .in("id", staleIds)
        : Promise.resolve({ error: null }),
      syncQuizQuestions(),
      supabase.from("sop_versions").insert({
        sop_id: sopId,
        version_number: nextVersion,
        title,
        category_id: categoryId,
        status: effectiveStatus,
        steps_snapshot: snapshotPayload,
        created_by: userId,
        change_note: changeNote || `Updated to v${nextVersion}`,
      }),
      recordAuditEvent({
        actorId: userId,
        action: "sop.updated",
        entityType: "sop",
        entityId: sopId,
        summary: `Updated SOP "${title}" to v${nextVersion} (${effectiveStatus})`,
        metadata: {
          status: effectiveStatus,
          version: nextVersion,
          stepCount: steps.length,
          quizCount: quizRowsPayload.length,
        },
      }),
    ]);

    if (priorAcks && priorAcks.length > 0) {
      await createWorkspaceNotifications(
        priorAcks.map((ack) => ({
          userId: ack.user_id,
          actorId: userId,
          type: "sop_updated",
          title: `SOP updated to v${nextVersion}: ${title}`,
          body: changeNote || "Review the changes and re-acknowledge.",
          href: `/sops/${sopId}`,
        }))
      );
    }
  }

  invalidateWorkspaceTags([
    CACHE_TAGS.sops,
    CACHE_TAGS.categories,
    CACHE_TAGS.sop(sopId),
  ]);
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

  const auth = await getAuthorizedSession();
  if ("error" in auth) return { error: auth.error };

  if (!canCreateOrEditSop(auth.role)) {
    return { error: "Only Managers and CEOs can duplicate SOPs." };
  }

  const { supabase, userId } = auth;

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
    created_by: userId,
    current_version: 1,
  });

  if (insertSopError) {
    return { error: insertSopError.message };
  }

  const stepsToClone = sourceSteps ?? [];
  const copiedStoragePaths: string[] = [];

  // Copy all step images concurrently instead of sequentially
  const newSteps = await Promise.all(
    stepsToClone.map(async (srcStep, index) => {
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

      return {
        id: newStepId,
        sop_id: newSopId,
        step_order: index,
        title: srcStep.title,
        description: srcStep.description,
        image_path: newImagePath,
      };
    })
  );

  if (newSteps.length > 0) {
    const { error: stepsError } = await supabase
      .from("sop_steps")
      .insert(newSteps);

    if (stepsError) {
      await Promise.all([
        supabase.from("sops").delete().eq("id", newSopId),
        copiedStoragePaths.length > 0
          ? supabase.storage.from("sop-images").remove(copiedStoragePaths)
          : Promise.resolve(),
      ]);
      return { error: stepsError.message };
    }
  }

  const snapshotPayload: SopVersionStepSnapshot[] = newSteps.map((s) => ({
    id: s.id,
    step_order: s.step_order,
    title: s.title,
    description: s.description,
    image_path: s.image_path,
  }));

  await Promise.all([
    supabase.from("sop_versions").insert({
      sop_id: newSopId,
      version_number: 1,
      title: copyTitle,
      category_id: sourceSop.category_id,
      status: "draft",
      steps_snapshot: snapshotPayload,
      created_by: userId,
      change_note: `Duplicated from "${sourceSop.title}"`,
    }),
    recordAuditEvent({
      actorId: userId,
      action: "sop.duplicated",
      entityType: "sop",
      entityId: newSopId,
      summary: `Duplicated "${sourceSop.title}" as draft`,
      metadata: { sourceSopId },
    }),
  ]);

  invalidateWorkspaceTags([CACHE_TAGS.sops, CACHE_TAGS.categories]);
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

  const auth = await getAuthorizedSession();
  if ("error" in auth) return { error: auth.error };

  if (!canCreateOrEditSop(auth.role)) {
    return { error: "Only Managers and CEOs can change SOP status." };
  }

  const { supabase, userId } = auth;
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
    actorId: userId,
    action: "sop.status_changed",
    entityType: "sop",
    entityId: updated.id,
    summary: `Changed "${updated.title}" to ${updated.status}`,
    metadata: { status: updated.status },
  });

  invalidateWorkspaceTags([
    CACHE_TAGS.sops,
    CACHE_TAGS.categories,
    CACHE_TAGS.sop(updated.id),
  ]);
  revalidatePath("/", "layout");
  revalidatePath("/categories");
  revalidatePath(`/sops/${updated.id}`);

  return { status: updated.status as SopStatus };
}

export async function acknowledgeSopAction(
  sopId: string,
  versionNumber: number
): Promise<{ acknowledgedAt?: string; error?: string }> {
  const parsed = acknowledgeSopSchema.safeParse({ sopId, versionNumber });
  if (!parsed.success) {
    return { error: "Invalid SOP acknowledgment request." };
  }

  const auth = await getAuthorizedSession();
  if ("error" in auth) return { error: auth.error };

  const { supabase, userId } = auth;
  const nowIso = new Date().toISOString();

  const { error: upsertError } = await supabase
    .from("sop_acknowledgments")
    .upsert(
      {
        sop_id: parsed.data.sopId,
        user_id: userId,
        acknowledged_version: parsed.data.versionNumber,
        acknowledged_at: nowIso,
      },
      { onConflict: "sop_id,user_id" }
    );

  if (upsertError) {
    return { error: upsertError.message };
  }

  await recordAuditEvent({
    actorId: userId,
    action: "sop.acknowledged",
    entityType: "sop",
    entityId: parsed.data.sopId,
    summary: `Acknowledged SOP v${parsed.data.versionNumber}`,
    metadata: { version: parsed.data.versionNumber },
  });

  invalidateWorkspaceTags([CACHE_TAGS.acks, CACHE_TAGS.sop(parsed.data.sopId)]);
  revalidatePath("/");
  revalidatePath(`/sops/${parsed.data.sopId}`);

  return { acknowledgedAt: nowIso };
}

export async function flagSopStepAction(
  payload: FlagSopStepPayload
): Promise<{ flagId?: string; error?: string }> {
  const parsed = flagSopStepSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Check your feedback and try again.",
    };
  }

  const auth = await getAuthorizedSession();
  if ("error" in auth) return { error: auth.error };

  const { supabase, userId } = auth;
  const [{ data: inserted, error: insertError }, { data: sopMeta }] =
    await Promise.all([
      supabase
        .from("sop_step_flags")
        .insert({
          sop_id: parsed.data.sopId,
          step_id: parsed.data.stepId,
          step_title_snapshot: parsed.data.stepTitle,
          reported_by: userId,
          note: parsed.data.note,
          status: "open",
        })
        .select("id")
        .single(),
      supabase
        .from("sops")
        .select("title, created_by")
        .eq("id", parsed.data.sopId)
        .maybeSingle(),
    ]);

  if (insertError || !inserted) {
    return { error: insertError?.message ?? "Unable to submit step flag." };
  }

  await Promise.all([
    recordAuditEvent({
      actorId: userId,
      action: "sop.step_flagged",
      entityType: "sop",
      entityId: parsed.data.sopId,
      summary: `Flagged step "${parsed.data.stepTitle}" as outdated`,
      metadata: { stepId: parsed.data.stepId, flagId: inserted.id },
    }),
    sopMeta?.created_by
      ? createWorkspaceNotifications([
          {
            userId: sopMeta.created_by,
            actorId: userId,
            type: "sop_flagged",
            title: `Outdated step flagged in "${sopMeta.title}"`,
            body: `${parsed.data.stepTitle}: ${parsed.data.note}`,
            href: `/sops/${parsed.data.sopId}`,
          },
        ])
      : Promise.resolve(),
  ]);

  invalidateWorkspaceTags([CACHE_TAGS.flags, CACHE_TAGS.sop(parsed.data.sopId)]);
  revalidatePath("/");
  revalidatePath(`/sops/${parsed.data.sopId}`);

  return { flagId: inserted.id };
}

export async function resolveSopFlagAction(
  flagId: string,
  sopId: string
): Promise<{ error?: string }> {
  const parsed = resolveSopFlagSchema.safeParse({ flagId, sopId });
  if (!parsed.success) {
    return { error: "Invalid flag identifier." };
  }

  const auth = await getAuthorizedSession();
  if ("error" in auth) return { error: auth.error };

  if (!canCreateOrEditSop(auth.role)) {
    return { error: "Only Managers and CEOs can resolve flags." };
  }

  const { supabase, userId } = auth;
  const { error: updateError } = await supabase
    .from("sop_step_flags")
    .update({
      status: "resolved",
      resolved_by: userId,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.flagId)
    .eq("sop_id", parsed.data.sopId);

  if (updateError) {
    return { error: updateError.message };
  }

  await recordAuditEvent({
    actorId: userId,
    action: "sop.flag_resolved",
    entityType: "sop",
    entityId: parsed.data.sopId,
    summary: "Resolved an outdated-step flag",
    metadata: { flagId: parsed.data.flagId },
  });

  invalidateWorkspaceTags([CACHE_TAGS.flags, CACHE_TAGS.sop(parsed.data.sopId)]);
  revalidatePath("/");
  revalidatePath(`/sops/${parsed.data.sopId}`);

  return {};
}

export async function toggleSopPinAction(
  sopId: string,
  isPinned: boolean
): Promise<{ isPinned?: boolean; error?: string }> {
  const parsed = toggleSopPinSchema.safeParse({ sopId, isPinned });
  if (!parsed.success) {
    return { error: "Invalid SOP pin request." };
  }

  const auth = await getAuthorizedSession();
  if ("error" in auth) return { error: auth.error };

  if (!canCreateOrEditSop(auth.role)) {
    return { error: "Only Managers and CEOs can pin SOPs." };
  }

  const { supabase, userId } = auth;
  const { data: updated, error: updateError } = await supabase
    .from("sops")
    .update({ is_pinned: parsed.data.isPinned })
    .eq("id", parsed.data.sopId)
    .select("id, title, is_pinned")
    .maybeSingle();

  if (updateError) {
    return { error: updateError.message };
  }

  if (!updated) {
    return { error: "SOP not found." };
  }

  await recordAuditEvent({
    actorId: userId,
    action: updated.is_pinned ? "sop.pinned" : "sop.unpinned",
    entityType: "sop",
    entityId: updated.id,
    summary: updated.is_pinned
      ? `Pinned "${updated.title}"`
      : `Unpinned "${updated.title}"`,
  });

  invalidateWorkspaceTags([CACHE_TAGS.sops, CACHE_TAGS.sop(updated.id)]);
  revalidatePath("/");
  revalidatePath(`/sops/${updated.id}`);

  return { isPinned: updated.is_pinned };
}

export async function verifySopAction(
  sopId: string
): Promise<{ verifiedAt?: string; error?: string }> {
  const parsed = verifySopSchema.safeParse({ sopId });
  if (!parsed.success) {
    return { error: "Invalid SOP identifier." };
  }

  const auth = await getAuthorizedSession();
  if ("error" in auth) return { error: auth.error };

  if (!canCreateOrEditSop(auth.role)) {
    return { error: "Only Managers and CEOs can verify SOPs." };
  }

  const { supabase, userId } = auth;
  const nowIso = new Date().toISOString();

  const { data: updated, error: updateError } = await supabase
    .from("sops")
    .update({
      verified_at: nowIso,
      verified_by: userId,
    })
    .eq("id", parsed.data.sopId)
    .select("id, title")
    .maybeSingle();

  if (updateError) {
    return { error: updateError.message };
  }

  if (!updated) {
    return { error: "SOP not found." };
  }

  await recordAuditEvent({
    actorId: userId,
    action: "sop.verified",
    entityType: "sop",
    entityId: updated.id,
    summary: `Verified accuracy of "${updated.title}"`,
  });

  invalidateWorkspaceTags([CACHE_TAGS.sops, CACHE_TAGS.sop(updated.id)]);
  revalidatePath("/");
  revalidatePath(`/sops/${updated.id}`);

  return { verifiedAt: nowIso };
}

export async function restoreSopVersionAction(
  sopId: string,
  versionId: string
): Promise<{ newVersion?: number; error?: string }> {
  const parsed = restoreSopVersionSchema.safeParse({ sopId, versionId });
  if (!parsed.success) {
    return { error: "Invalid SOP version selection." };
  }

  const auth = await getAuthorizedSession();
  if ("error" in auth) return { error: auth.error };

  if (!canCreateOrEditSop(auth.role)) {
    return { error: "Only Managers and CEOs can restore SOP versions." };
  }

  const { supabase, userId } = auth;

  const [
    { data: targetVersion },
    { data: currentSop },
    { data: existingSteps },
  ] = await Promise.all([
    supabase
      .from("sop_versions")
      .select("id, version_number, title, category_id, status, steps_snapshot")
      .eq("id", parsed.data.versionId)
      .eq("sop_id", parsed.data.sopId)
      .maybeSingle(),
    supabase
      .from("sops")
      .select("id, category_id, current_version")
      .eq("id", parsed.data.sopId)
      .maybeSingle(),
    supabase.from("sop_steps").select("id").eq("sop_id", parsed.data.sopId),
  ]);

  if (!targetVersion || !currentSop) {
    return { error: "Version snapshot could not be found." };
  }

  const restoredCategoryId = targetVersion.category_id ?? currentSop.category_id;
  const nextVersion = (currentSop.current_version ?? 1) + 1;
  const snapshotSteps = Array.isArray(targetVersion.steps_snapshot)
    ? (targetVersion.steps_snapshot as SopVersionStepSnapshot[])
    : [];

  if (snapshotSteps.length === 0) {
    return { error: "Cannot restore a version with zero steps." };
  }

  const { error: updateSopError } = await supabase
    .from("sops")
    .update({
      title: targetVersion.title,
      category_id: restoredCategoryId,
      status: targetVersion.status,
      current_version: nextVersion,
    })
    .eq("id", parsed.data.sopId);

  if (updateSopError) {
    return { error: updateSopError.message };
  }

  const restoredStepRows = snapshotSteps.map((step, index) => ({
    id: step.id,
    sop_id: parsed.data.sopId,
    step_order: index,
    title: step.title,
    description: step.description,
    image_path: step.image_path,
  }));

  const { error: upsertError } = await supabase
    .from("sop_steps")
    .upsert(restoredStepRows, { onConflict: "id" });

  if (upsertError) {
    return { error: upsertError.message };
  }

  const retainedIds = new Set(restoredStepRows.map((s) => s.id));
  const staleIds = (existingSteps ?? [])
    .map((row) => row.id)
    .filter((id) => !retainedIds.has(id));

  await Promise.all([
    staleIds.length > 0
      ? supabase
          .from("sop_steps")
          .delete()
          .eq("sop_id", parsed.data.sopId)
          .in("id", staleIds)
      : Promise.resolve({ error: null }),
    supabase.from("sop_versions").insert({
      sop_id: parsed.data.sopId,
      version_number: nextVersion,
      title: targetVersion.title,
      category_id: restoredCategoryId,
      status: targetVersion.status,
      steps_snapshot: restoredStepRows.map((s) => ({
        id: s.id,
        step_order: s.step_order,
        title: s.title,
        description: s.description,
        image_path: s.image_path,
      })),
      created_by: userId,
      change_note: `Restored from v${targetVersion.version_number}`,
    }),
    recordAuditEvent({
      actorId: userId,
      action: "sop.version_restored",
      entityType: "sop",
      entityId: parsed.data.sopId,
      summary: `Restored "${targetVersion.title}" from v${targetVersion.version_number} as v${nextVersion}`,
      metadata: {
        fromVersion: targetVersion.version_number,
        newVersion: nextVersion,
      },
    }),
  ]);

  invalidateWorkspaceTags([
    CACHE_TAGS.sops,
    CACHE_TAGS.categories,
    CACHE_TAGS.sop(parsed.data.sopId),
  ]);
  revalidatePath("/", "layout");
  revalidatePath("/categories");
  revalidatePath(`/sops/${parsed.data.sopId}`);
  revalidatePath(`/sops/${parsed.data.sopId}/edit`);

  return { newVersion: nextVersion };
}

export async function toggleSopBookmarkAction(
  sopId: string,
  isBookmarked: boolean
): Promise<{ isBookmarked?: boolean; error?: string }> {
  const parsed = toggleSopBookmarkSchema.safeParse({ sopId, isBookmarked });
  if (!parsed.success) {
    return { error: "Invalid bookmark request." };
  }

  const auth = await getAuthorizedSession();
  if ("error" in auth) return { error: auth.error };

  const { supabase, userId } = auth;

  if (parsed.data.isBookmarked) {
    const { error } = await supabase.from("sop_bookmarks").upsert(
      { user_id: userId, sop_id: parsed.data.sopId },
      { onConflict: "user_id,sop_id" }
    );
    if (error) return { error: error.message };
  } else {
    const { error } = await supabase
      .from("sop_bookmarks")
      .delete()
      .eq("user_id", userId)
      .eq("sop_id", parsed.data.sopId);
    if (error) return { error: error.message };
  }

  revalidatePath("/");
  revalidatePath(`/sops/${parsed.data.sopId}`);
  return { isBookmarked: parsed.data.isBookmarked };
}

export async function generateAiSopProposalAction(rawPayload: {
  instructions: string;
  availableCategories: { id: string; name: string }[];
}): Promise<{ proposal?: GeneratedSopProposal; error?: string }> {
  const auth = await getAuthorizedSession();
  if ("error" in auth) return { error: auth.error };

  const parsed = generateAiSopSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Describe what your SOP needs to cover.",
    };
  }

  try {
    const proposal = await generateSopProposalWithGemini({
      instructions: parsed.data.instructions,
      availableCategories: parsed.data.availableCategories,
    });
    return { proposal };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Unable to generate SOP proposal right now.",
    };
  }
}

export async function generateAiQuizAction(rawPayload: {
  title: string;
  steps: { title: string; description: string }[];
}): Promise<{ quiz?: GeneratedQuizItem[]; error?: string }> {
  const auth = await getAuthorizedSession();
  if ("error" in auth) return { error: auth.error };

  const parsed = generateAiQuizSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Add a title and at least one step before generating a quiz.",
    };
  }

  try {
    const quiz = await generateQuizFromSopWithGemini({
      title: parsed.data.title,
      steps: parsed.data.steps,
    });
    return { quiz };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Unable to generate quiz questions right now.",
    };
  }
}

export async function askWorkspaceAiAction(rawPayload: {
  question: string;
}): Promise<{ result?: AskWorkspaceAiResult; error?: string }> {
  const auth = await getAuthorizedSession();
  if ("error" in auth) return { error: auth.error };

  const parsed = askWorkspaceAiSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Ask a question about a procedure or SOP.",
    };
  }

  try {
    const sopCorpus = await getCachedPublishedSopCorpus();
    const result = await askWorkspaceAiWithGemini({
      question: parsed.data.question,
      sopCorpus,
    });
    return { result };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Unable to query Workspace AI right now.",
    };
  }
}

export async function autoSpotlightStepAction(rawPayload: {
  stepTitle: string;
  stepDescription?: string;
  calloutHint?: string | null;
  imageBase64: string;
  mimeType: "image/webp" | "image/png" | "image/jpeg";
}): Promise<{ calloutBox?: StepCalloutBox | null; error?: string }> {
  const auth = await getAuthorizedSession();
  if ("error" in auth) return { error: auth.error };

  const parsed = autoSpotlightStepSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Screenshot could not be analyzed for spotlight detection.",
    };
  }

  try {
    const calloutBox = await detectStepSpotlightWithGemini({
      stepTitle: parsed.data.stepTitle,
      stepDescription: parsed.data.stepDescription,
      calloutHint: parsed.data.calloutHint,
      imageBase64: parsed.data.imageBase64,
      mimeType: parsed.data.mimeType,
    });
    return { calloutBox };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Unable to detect spotlight region on this screenshot.",
    };
  }
}

export async function generateAiStepVisualAction(rawPayload: {
  stepTitle: string;
  stepDescription?: string;
  visualPrompt: string;
  calloutHint?: string | null;
  blueprint?: VisualBlueprintId;
}): Promise<{
  svg?: string;
  calloutBox?: StepCalloutBox | null;
  error?: string;
}> {
  const auth = await getAuthorizedSession();
  if ("error" in auth) return { error: auth.error };

  const parsed = generateStepVisualSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Describe what UI visual or screen you want to generate.",
    };
  }

  try {
    const result = await generateStepVisualSvgWithGemini({
      stepTitle: parsed.data.stepTitle,
      stepDescription: parsed.data.stepDescription,
      visualPrompt: parsed.data.visualPrompt,
      calloutHint: parsed.data.calloutHint,
      blueprint: parsed.data.blueprint,
    });
    return { svg: result.svg, calloutBox: result.calloutBox };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Unable to generate UI visual right now.",
    };
  }
}

export interface QuizSubmissionResult {
  score?: number;
  totalQuestions?: number;
  passed?: boolean;
  attemptNumber?: number;
  questionResults?: {
    questionId: string;
    correct: boolean;
    explanation: string | null;
  }[];
  error?: string;
}

export async function submitQuizAttemptAction(rawPayload: {
  sopId: string;
  enteredName: string;
  answers: number[];
}): Promise<QuizSubmissionResult> {
  const parsed = submitQuizAttemptSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Enter your name and answer all questions.",
    };
  }

  const auth = await getAuthorizedSession();
  if ("error" in auth) return { error: auth.error };

  const { supabase, userId } = auth;
  const { sopId, enteredName, answers } = parsed.data;

  const [{ data: sopRow }, { data: questions }] = await Promise.all([
    supabase
      .from("sops")
      .select("id, title, current_version")
      .eq("id", sopId)
      .maybeSingle(),
    supabase
      .from("sop_quiz_questions")
      .select("id, correct_index, explanation")
      .eq("sop_id", sopId)
      .order("question_order", { ascending: true }),
  ]);

  if (!sopRow) {
    return { error: "SOP not found." };
  }

  const orderedQuestions = questions ?? [];
  if (orderedQuestions.length === 0) {
    return { error: "This SOP does not have a Knowledge Check quiz yet." };
  }

  if (answers.length < orderedQuestions.length) {
    return { error: "Please answer every question before submitting." };
  }

  const currentVersion = sopRow.current_version ?? 1;

  const { count: priorAttemptCount } = await supabase
    .from("sop_quiz_attempts")
    .select("*", { count: "exact", head: true })
    .eq("sop_id", sopId)
    .eq("user_id", userId)
    .eq("sop_version", currentVersion);

  let score = 0;
  const questionResults = orderedQuestions.map((q, index) => {
    const isCorrect = answers[index] === q.correct_index;
    if (isCorrect) score += 1;
    return {
      questionId: q.id,
      correct: isCorrect,
      explanation: q.explanation ?? null,
    };
  });

  const totalQuestions = orderedQuestions.length;
  const passed = score === totalQuestions; // 100% required to verify full understanding
  const attemptNumber = (priorAttemptCount ?? 0) + 1;

  const { error: insertError } = await supabase
    .from("sop_quiz_attempts")
    .insert({
      sop_id: sopId,
      sop_version: currentVersion,
      user_id: userId,
      entered_name: enteredName,
      score,
      total_questions: totalQuestions,
      passed,
      attempt_number: attemptNumber,
      answers: answers.slice(0, totalQuestions),
    });

  if (insertError) {
    return { error: insertError.message };
  }

  // Passing 100% automatically records the user's SOP read acknowledgment
  if (passed) {
    await supabase.from("sop_acknowledgments").upsert(
      {
        sop_id: sopId,
        user_id: userId,
        acknowledged_version: currentVersion,
        acknowledged_at: new Date().toISOString(),
      },
      { onConflict: "sop_id,user_id" }
    );
  }

  await recordAuditEvent({
    actorId: userId,
    action: passed ? "sop.quiz_passed" : "sop.quiz_attempted",
    entityType: "sop",
    entityId: sopId,
    summary: `${enteredName} scored ${score}/${totalQuestions} on "${sopRow.title}" (attempt #${attemptNumber})`,
    metadata: {
      enteredName,
      score,
      totalQuestions,
      passed,
      attemptNumber,
      version: currentVersion,
    },
  });

  invalidateWorkspaceTags([CACHE_TAGS.sops, CACHE_TAGS.acks]);
  revalidatePath("/");
  revalidatePath(`/sops/${sopId}`);

  return {
    score,
    totalQuestions,
    passed,
    attemptNumber,
    questionResults,
  };
}
