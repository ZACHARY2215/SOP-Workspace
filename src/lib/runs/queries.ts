import {
  createAdminClient,
  isServiceRoleConfigured,
} from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { SopRunStatus, StepCalloutBox } from "@/lib/types/database";

if (typeof window !== "undefined") {
  throw new Error("runs/queries must only be used on the server.");
}

export interface SopRunListItem {
  id: string;
  sopId: string | null;
  sopVersion: number;
  sopTitleSnapshot: string;
  runLabel: string;
  startedBy: string;
  starterName: string;
  status: SopRunStatus;
  totalSteps: number;
  completedSteps: number;
  signoffName: string | null;
  startedAt: string;
  completedAt: string | null;
}

export interface RunSelectableSop {
  id: string;
  title: string;
  categoryName: string;
  stepCount: number;
}

export interface RunsListPayload {
  runs: SopRunListItem[];
  publishedSops: RunSelectableSop[];
}

export interface LoadedRunStep {
  id: string;
  stepId: string | null;
  stepOrder: number;
  stepTitleSnapshot: string;
  isCompleted: boolean;
  note: string | null;
  completedAt: string | null;
  descriptionHtml: string | null;
  signedImageUrl: string | null;
  calloutBox: StepCalloutBox | null;
}

export interface LoadedSopRunDetail extends SopRunListItem {
  steps: LoadedRunStep[];
}

interface RelProfile {
  full_name: string | null;
  email: string | null;
}

interface RelCategory {
  name: string;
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

export async function fetchRunsListPayload(params: {
  viewerId: string;
  isManagerOrCeo: boolean;
}): Promise<RunsListPayload> {
  const client = isServiceRoleConfigured()
    ? createAdminClient()
    : await createClient();

  let runsQuery = client
    .from("sop_runs")
    .select(
      "id, sop_id, sop_version, sop_title_snapshot, run_label, started_by, status, total_steps, completed_steps, signoff_name, started_at, completed_at, starter:profiles!sop_runs_started_by_fkey(full_name, email)"
    )
    .order("started_at", { ascending: false })
    .limit(100);

  if (!params.isManagerOrCeo) {
    runsQuery = runsQuery.eq("started_by", params.viewerId);
  }

  const [{ data: runsData }, { data: sopsData }] = await Promise.all([
    runsQuery,
    client
      .from("sops")
      .select("id, title, categories(name), sop_steps(id)")
      .eq("status", "published")
      .order("title", { ascending: true }),
  ]);

  const runs: SopRunListItem[] = (runsData ?? []).map((row) => ({
    id: row.id,
    sopId: row.sop_id,
    sopVersion: row.sop_version,
    sopTitleSnapshot: row.sop_title_snapshot,
    runLabel: row.run_label,
    startedBy: row.started_by,
    starterName: labelProfile(row.starter as RelProfile | RelProfile[] | null),
    status: row.status as SopRunStatus,
    totalSteps: row.total_steps,
    completedSteps: row.completed_steps,
    signoffName: row.signoff_name,
    startedAt: row.started_at,
    completedAt: row.completed_at,
  }));

  const publishedSops: RunSelectableSop[] = (sopsData ?? []).map((row) => {
    const cat = firstRel(row.categories as RelCategory | RelCategory[] | null);
    const steps = (row.sop_steps as { id: string }[] | null) ?? [];
    return {
      id: row.id,
      title: row.title,
      categoryName: cat?.name ?? "Uncategorized",
      stepCount: steps.length,
    };
  });

  return { runs, publishedSops };
}

export async function fetchRunDetailPayload(params: {
  runId: string;
  viewerId: string;
  isManagerOrCeo: boolean;
}): Promise<LoadedSopRunDetail | null> {
  const client = isServiceRoleConfigured()
    ? createAdminClient()
    : await createClient();

  const [{ data: runRow }, { data: runStepsData }] = await Promise.all([
    client
      .from("sop_runs")
      .select(
        "id, sop_id, sop_version, sop_title_snapshot, run_label, started_by, status, total_steps, completed_steps, signoff_name, started_at, completed_at, starter:profiles!sop_runs_started_by_fkey(full_name, email)"
      )
      .eq("id", params.runId)
      .maybeSingle(),
    client
      .from("sop_run_steps")
      .select(
        "id, step_id, step_order, step_title_snapshot, is_completed, note, completed_at"
      )
      .eq("run_id", params.runId)
      .order("step_order", { ascending: true }),
  ]);

  if (!runRow) return null;
  if (!params.isManagerOrCeo && runRow.started_by !== params.viewerId) {
    return null;
  }

  const rawRunSteps = runStepsData ?? [];
  const stepIds = rawRunSteps
    .map((s) => s.step_id)
    .filter((id): id is string => Boolean(id));

  const stepDetailMap = new Map<
    string,
    {
      description: string | null;
      imagePath: string | null;
      calloutBox: StepCalloutBox | null;
    }
  >();

  if (stepIds.length > 0) {
    const { data: liveSteps } = await client
      .from("sop_steps")
      .select("id, description, image_path, callout_box")
      .in("id", stepIds);

    for (const st of liveSteps ?? []) {
      stepDetailMap.set(st.id, {
        description: st.description ?? null,
        imagePath: st.image_path ?? null,
        calloutBox: (st.callout_box as StepCalloutBox | null) ?? null,
      });
    }
  }

  const imagePaths = Array.from(stepDetailMap.values())
    .map((s) => s.imagePath)
    .filter((p): p is string => Boolean(p));

  const signedUrlMap = new Map<string, string>();
  if (imagePaths.length > 0) {
    try {
      const { data: signed } = await client.storage
        .from("sop-images")
        .createSignedUrls(imagePaths, 3600);
      for (const item of signed ?? []) {
        if (item.path && item.signedUrl) {
          signedUrlMap.set(item.path, item.signedUrl);
        }
      }
    } catch {
      // Continue cleanly without screenshots if signing fails
    }
  }

  const steps: LoadedRunStep[] = rawRunSteps.map((rs) => {
    const meta = rs.step_id ? stepDetailMap.get(rs.step_id) : undefined;
    const signedImageUrl =
      meta?.imagePath ? (signedUrlMap.get(meta.imagePath) ?? null) : null;

    return {
      id: rs.id,
      stepId: rs.step_id,
      stepOrder: rs.step_order,
      stepTitleSnapshot: rs.step_title_snapshot,
      isCompleted: Boolean(rs.is_completed),
      note: rs.note ?? null,
      completedAt: rs.completed_at ?? null,
      descriptionHtml: meta?.description ?? null,
      signedImageUrl,
      calloutBox: meta?.calloutBox ?? null,
    };
  });

  return {
    id: runRow.id,
    sopId: runRow.sop_id,
    sopVersion: runRow.sop_version,
    sopTitleSnapshot: runRow.sop_title_snapshot,
    runLabel: runRow.run_label,
    startedBy: runRow.started_by,
    starterName: labelProfile(
      runRow.starter as RelProfile | RelProfile[] | null
    ),
    status: runRow.status as SopRunStatus,
    totalSteps: runRow.total_steps,
    completedSteps: runRow.completed_steps,
    signoffName: runRow.signoff_name,
    startedAt: runRow.started_at,
    completedAt: runRow.completed_at,
    steps,
  };
}
