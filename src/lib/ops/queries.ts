import {
  createAdminClient,
  isServiceRoleConfigured,
} from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/lib/types/database";

if (typeof window !== "undefined") {
  throw new Error("ops/queries must only be used on the server.");
}

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

export interface OpsPendingDraftRow {
  id: string;
  title: string;
  categoryName: string;
  createdById: string | null;
  authorName: string;
  authorRole: UserRole;
  stepCount: number;
  updatedAt: string;
}

export interface OpsQuizStruggleRow {
  key: string;
  sopId: string;
  sopTitle: string;
  sopVersion: number;
  userId: string;
  enteredName: string;
  attemptsCount: number;
  bestScore: number;
  totalQuestions: number;
  passed: boolean;
  needsFollowUp: boolean;
  lastAttemptAt: string;
}

export interface OpsOpenFlagRow {
  id: string;
  sopId: string;
  sopTitle: string;
  stepTitleSnapshot: string;
  reporterName: string;
  note: string;
  createdAt: string;
}

export interface OpsOverdueSopRow {
  id: string;
  title: string;
  categoryName: string;
  verifiedAt: string | null;
  updatedAt: string;
  neverVerified: boolean;
}

export interface OpsHubPayload {
  pendingDrafts: OpsPendingDraftRow[];
  quizRows: OpsQuizStruggleRow[];
  openFlags: OpsOpenFlagRow[];
  overdueSops: OpsOverdueSopRow[];
}

interface RelProfile {
  full_name: string | null;
  email: string | null;
  role?: UserRole;
}

interface RelName {
  name?: string | null;
  title?: string | null;
}

function firstRel<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

function labelProfile(p: RelProfile | RelProfile[] | null | undefined): string {
  const row = firstRel(p);
  if (!row) return "Team member";
  return row.full_name?.trim() || row.email || "Team member";
}

export async function fetchOpsHubPayload(): Promise<OpsHubPayload> {
  const client = isServiceRoleConfigured()
    ? createAdminClient()
    : await createClient();

  const [
    { data: draftsData },
    { data: quizData },
    { data: flagsData },
    { data: publishedData },
  ] = await Promise.all([
    client
      .from("sops")
      .select(
        "id, title, created_by, updated_at, categories(name), creator:profiles!sops_created_by_fkey(full_name, email, role), sop_steps(id)"
      )
      .eq("status", "draft")
      .order("updated_at", { ascending: false })
      .limit(50),
    client
      .from("sop_quiz_attempts")
      .select(
        "sop_id, sop_version, user_id, entered_name, score, total_questions, passed, created_at, sops(title)"
      )
      .order("created_at", { ascending: false })
      .limit(250),
    client
      .from("sop_step_flags")
      .select(
        "id, sop_id, step_title_snapshot, note, created_at, sops(title), profiles:profiles!sop_step_flags_reported_by_fkey(full_name, email)"
      )
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(60),
    client
      .from("sops")
      .select("id, title, verified_at, updated_at, categories(name)")
      .eq("status", "published")
      .order("verified_at", { ascending: true, nullsFirst: true })
      .limit(80),
  ]);

  const pendingDrafts: OpsPendingDraftRow[] = (draftsData ?? []).map((row) => {
    const cat = firstRel(row.categories as RelName | RelName[] | null);
    const creator = firstRel(row.creator as RelProfile | RelProfile[] | null);
    const steps = (row.sop_steps as { id: string }[] | null) ?? [];

    return {
      id: row.id,
      title: row.title,
      categoryName: cat?.name ?? "Uncategorized",
      createdById: row.created_by,
      authorName: labelProfile(creator),
      authorRole: (creator?.role ?? "worker") as UserRole,
      stepCount: steps.length,
      updatedAt: row.updated_at,
    };
  });

  const quizAggMap = new Map<string, OpsQuizStruggleRow>();
  for (const row of quizData ?? []) {
    const sopRel = firstRel(row.sops as RelName | RelName[] | null);
    const sopTitle = sopRel?.title ?? "SOP";
    const key = `${row.sop_id}:${row.sop_version}:${row.user_id}`;
    const existing = quizAggMap.get(key);

    if (!existing) {
      quizAggMap.set(key, {
        key,
        sopId: row.sop_id,
        sopTitle,
        sopVersion: row.sop_version,
        userId: row.user_id,
        enteredName: row.entered_name,
        attemptsCount: 1,
        bestScore: row.score,
        totalQuestions: row.total_questions,
        passed: Boolean(row.passed),
        needsFollowUp: false,
        lastAttemptAt: row.created_at,
      });
    } else {
      existing.attemptsCount += 1;
      existing.bestScore = Math.max(existing.bestScore, row.score);
      existing.passed = existing.passed || Boolean(row.passed);
      if (row.created_at > existing.lastAttemptAt) {
        existing.lastAttemptAt = row.created_at;
        existing.enteredName = row.entered_name;
      }
    }
  }

  const quizRows = Array.from(quizAggMap.values())
    .map((item) => ({
      ...item,
      needsFollowUp:
        item.attemptsCount >= 3 || (!item.passed && item.attemptsCount >= 2),
    }))
    .sort((a, b) => {
      if (a.needsFollowUp !== b.needsFollowUp) {
        return a.needsFollowUp ? -1 : 1;
      }
      if (a.attemptsCount !== b.attemptsCount) {
        return b.attemptsCount - a.attemptsCount;
      }
      return b.lastAttemptAt.localeCompare(a.lastAttemptAt);
    });

  const openFlags: OpsOpenFlagRow[] = (flagsData ?? []).map((row) => {
    const sopRel = firstRel(row.sops as RelName | RelName[] | null);
    return {
      id: row.id,
      sopId: row.sop_id,
      sopTitle: sopRel?.title ?? "SOP",
      stepTitleSnapshot: row.step_title_snapshot,
      reporterName: labelProfile(
        row.profiles as RelProfile | RelProfile[] | null
      ),
      note: row.note,
      createdAt: row.created_at,
    };
  });

  const now = Date.now();
  const overdueSops: OpsOverdueSopRow[] = [];
  for (const row of publishedData ?? []) {
    const cat = firstRel(row.categories as RelName | RelName[] | null);
    const verifiedTs = row.verified_at
      ? new Date(row.verified_at).getTime()
      : null;
    const isOverdue =
      verifiedTs === null ||
      Number.isNaN(verifiedTs) ||
      now - verifiedTs > NINETY_DAYS_MS;

    if (isOverdue) {
      overdueSops.push({
        id: row.id,
        title: row.title,
        categoryName: cat?.name ?? "Uncategorized",
        verifiedAt: row.verified_at,
        updatedAt: row.updated_at,
        neverVerified: !row.verified_at,
      });
    }
  }

  return {
    pendingDrafts,
    quizRows,
    openFlags,
    overdueSops,
  };
}
