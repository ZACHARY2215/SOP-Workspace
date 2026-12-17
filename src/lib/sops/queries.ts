import { cache } from "react";
import { canCreateOrEditSop } from "@/lib/auth/permissions";
import {
  getCachedSopDetail,
  getCachedTeamMembersBasic,
} from "@/lib/cache/workspace-cache";
import { createClient } from "@/lib/supabase/server";
import type {
  SopFlagStatus,
  SopQuizAttempt,
  SopStatus,
  SopVersionStepSnapshot,
  StepCalloutBox,
  UserRole,
} from "@/lib/types/database";
import { uuidSchema } from "@/lib/validations/sop";

export interface LoadedSopStep {
  id: string;
  step_order: number;
  title: string;
  description: string;
  image_path: string | null;
  signed_image_url: string | null;
  image_hint: string | null;
  narration_script: string | null;
  callout_box: StepCalloutBox | null;
}

export interface LoadedSopQuizQuestion {
  id: string;
  question_order: number;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string | null;
}

export interface LoadedSop {
  id: string;
  title: string;
  category_id: string;
  category_name: string;
  status: SopStatus;
  created_by: string | null;
  author_name: string;
  is_pinned: boolean;
  verified_at: string | null;
  verified_by_name: string | null;
  current_version: number;
  created_at: string;
  updated_at: string;
  steps: LoadedSopStep[];
  quizQuestions: LoadedSopQuizQuestion[];
}

export interface LoadedStepFlag {
  id: string;
  step_id: string | null;
  step_title_snapshot: string;
  reported_by: string | null;
  reporter_name: string;
  note: string;
  status: SopFlagStatus;
  created_at: string;
}

export interface LoadedSopVersion {
  id: string;
  version_number: number;
  title: string;
  category_id: string | null;
  status: SopStatus;
  steps_snapshot: SopVersionStepSnapshot[];
  author_name: string;
  change_note: string | null;
  created_at: string;
}

export interface ComplianceMemberRow {
  user_id: string;
  name: string;
  role: UserRole;
  acknowledged_version: number | null;
  acknowledged_at: string | null;
  is_current: boolean;
}

export interface QuizAttemptSummaryRow {
  user_id: string;
  entered_name: string;
  attempts_count: number;
  best_score: number;
  total_questions: number;
  passed: boolean;
  last_attempt_at: string;
}

export interface SopWorkspaceExtras {
  isBookmarked: boolean;
  myAcknowledgment: {
    acknowledged_version: number;
    acknowledged_at: string;
  } | null;
  openFlags: LoadedStepFlag[];
  versions: LoadedSopVersion[];
  complianceRoster: ComplianceMemberRow[];
  myQuizAttempts: SopQuizAttempt[];
  quizSummary: QuizAttemptSummaryRow[];
}

interface EmbeddedProfile {
  full_name: string | null;
  email: string | null;
}

function formatEmbeddedProfile(
  profile: EmbeddedProfile | EmbeddedProfile[] | null | undefined,
  fallback = "Team member"
): string {
  const row = Array.isArray(profile) ? profile[0] : profile;
  return row?.full_name?.trim() || row?.email?.trim() || fallback;
}

export const getSopWithSignedImages = cache(
  async (
    sopId: string,
    viewerRole: UserRole = "worker",
    viewerUserId?: string
  ): Promise<LoadedSop | null> => {
    if (!uuidSchema.safeParse(sopId).success) {
      return null;
    }

    const sop = await getCachedSopDetail(sopId);
    if (!sop) return null;

    const isOwnDraft =
      Boolean(viewerUserId) &&
      sop.status === "draft" &&
      sop.created_by === viewerUserId;

    if (sop.status !== "published" && !canCreateOrEditSop(viewerRole) && !isOwnDraft) {
      return null;
    }

    return sop;
  }
);

export const getSopWorkspaceExtras = cache(
  async (
    sopId: string,
    userId: string,
    viewerRole: UserRole,
    currentVersion: number,
    canViewAuthorHistory = false
  ): Promise<SopWorkspaceExtras> => {
    if (!uuidSchema.safeParse(sopId).success) {
      return {
        isBookmarked: false,
        myAcknowledgment: null,
        openFlags: [],
        versions: [],
        complianceRoster: [],
        myQuizAttempts: [],
        quizSummary: [],
      };
    }

    const supabase = await createClient();
    const isEditor = canCreateOrEditSop(viewerRole);

    const [
      { data: bookmarkRow },
      { data: ackRows },
      { data: flagRows },
      { data: versionRows },
      teamMembers,
      { data: quizAttemptRows },
    ] = await Promise.all([
      supabase
        .from("sop_bookmarks")
        .select("sop_id")
        .eq("sop_id", sopId)
        .eq("user_id", userId)
        .maybeSingle(),
      isEditor
        ? supabase
            .from("sop_acknowledgments")
            .select("user_id, acknowledged_version, acknowledged_at")
            .eq("sop_id", sopId)
        : supabase
            .from("sop_acknowledgments")
            .select("user_id, acknowledged_version, acknowledged_at")
            .eq("sop_id", sopId)
            .eq("user_id", userId),
      supabase
        .from("sop_step_flags")
        .select(
          "id, step_id, step_title_snapshot, reported_by, note, status, created_at, profiles!sop_step_flags_reported_by_fkey(full_name, email)"
        )
        .eq("sop_id", sopId)
        .eq("status", "open")
        .order("created_at", { ascending: false }),
      isEditor || canViewAuthorHistory
        ? supabase
            .from("sop_versions")
            .select(
              "id, version_number, title, category_id, status, steps_snapshot, change_note, created_at, profiles!sop_versions_created_by_fkey(full_name, email)"
            )
            .eq("sop_id", sopId)
            .order("version_number", { ascending: false })
            .limit(20)
        : Promise.resolve({ data: null }),
      isEditor ? getCachedTeamMembersBasic() : Promise.resolve([]),
      isEditor
        ? supabase
            .from("sop_quiz_attempts")
            .select(
              "id, sop_id, sop_version, user_id, entered_name, score, total_questions, passed, attempt_number, answers, created_at"
            )
            .eq("sop_id", sopId)
            .eq("sop_version", currentVersion)
            .order("created_at", { ascending: false })
            .limit(200)
        : supabase
            .from("sop_quiz_attempts")
            .select(
              "id, sop_id, sop_version, user_id, entered_name, score, total_questions, passed, attempt_number, answers, created_at"
            )
            .eq("sop_id", sopId)
            .eq("sop_version", currentVersion)
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .limit(25),
    ]);

    const ackByUser = new Map<
      string,
      { acknowledged_version: number; acknowledged_at: string }
    >();
    for (const row of ackRows ?? []) {
      ackByUser.set(row.user_id, {
        acknowledged_version: row.acknowledged_version,
        acknowledged_at: row.acknowledged_at,
      });
    }

    const myAcknowledgment = ackByUser.get(userId) ?? null;

    const openFlags: LoadedStepFlag[] = (flagRows ?? []).map((row) => ({
      id: row.id,
      step_id: row.step_id,
      step_title_snapshot: row.step_title_snapshot,
      reported_by: row.reported_by,
      reporter_name: formatEmbeddedProfile(
        row.profiles as EmbeddedProfile | EmbeddedProfile[] | null
      ),
      note: row.note,
      status: row.status as SopFlagStatus,
      created_at: row.created_at,
    }));

    const versions: LoadedSopVersion[] = (versionRows ?? []).map((row) => ({
      id: row.id,
      version_number: row.version_number,
      title: row.title,
      category_id: row.category_id,
      status: row.status as SopStatus,
      steps_snapshot: Array.isArray(row.steps_snapshot)
        ? (row.steps_snapshot as SopVersionStepSnapshot[])
        : [],
      author_name: formatEmbeddedProfile(
        row.profiles as EmbeddedProfile | EmbeddedProfile[] | null
      ),
      change_note: row.change_note ?? null,
      created_at: row.created_at,
    }));

    const complianceRoster: ComplianceMemberRow[] = isEditor
      ? teamMembers.map((member) => {
          const ack = ackByUser.get(member.id);
          return {
            user_id: member.id,
            name:
              member.full_name?.trim() ||
              member.email?.trim() ||
              "Team member",
            role: member.role,
            acknowledged_version: ack?.acknowledged_version ?? null,
            acknowledged_at: ack?.acknowledged_at ?? null,
            is_current: ack?.acknowledged_version === currentVersion,
          };
        })
      : [];

    const allAttempts: SopQuizAttempt[] = (quizAttemptRows ?? []).map((row) => ({
      id: row.id,
      sop_id: row.sop_id,
      sop_version: row.sop_version,
      user_id: row.user_id,
      entered_name: row.entered_name,
      score: row.score,
      total_questions: row.total_questions,
      passed: Boolean(row.passed),
      attempt_number: row.attempt_number,
      answers: Array.isArray(row.answers)
        ? (row.answers as number[])
        : [],
      created_at: row.created_at,
    }));

    const myQuizAttempts = allAttempts.filter((a) => a.user_id === userId);

    const summaryByUser = new Map<string, QuizAttemptSummaryRow>();
    if (isEditor) {
      for (const attempt of allAttempts) {
        const existing = summaryByUser.get(attempt.user_id);
        if (!existing) {
          summaryByUser.set(attempt.user_id, {
            user_id: attempt.user_id,
            entered_name: attempt.entered_name,
            attempts_count: 1,
            best_score: attempt.score,
            total_questions: attempt.total_questions,
            passed: attempt.passed,
            last_attempt_at: attempt.created_at,
          });
        } else {
          existing.attempts_count += 1;
          existing.best_score = Math.max(existing.best_score, attempt.score);
          existing.passed = existing.passed || attempt.passed;
        }
      }
    }

    const quizSummary = Array.from(summaryByUser.values()).sort(
      (a, b) => b.attempts_count - a.attempts_count
    );

    return {
      isBookmarked: Boolean(bookmarkRow),
      myAcknowledgment,
      openFlags,
      versions,
      complianceRoster,
      myQuizAttempts,
      quizSummary,
    };
  }
);
