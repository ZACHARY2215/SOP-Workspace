import { revalidateTag, unstable_cache } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CategoryWithCount } from "@/components/categories/categories-manager";
import type {
  DashboardCategory,
  DashboardSop,
} from "@/components/dashboard/dashboard-feed";
import type { AskAiCorpusItem } from "@/lib/sops/ai-generator";
import type { LoadedSop } from "@/lib/sops/queries";
import { stripHtmlToPlainText } from "@/lib/sops/rich-text";
import {
  createAdminClient,
  isServiceRoleConfigured,
} from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { SopStatus, StepCalloutBox, UserRole } from "@/lib/types/database";

if (typeof window !== "undefined") {
  throw new Error("workspace-cache must only be imported on the server.");
}

export const CACHE_TAGS = {
  categories: "categories",
  sops: "sops",
  flags: "flags",
  acks: "acks",
  tracks: "tracks",
  runs: "runs",
  teamCount: "team-count",
  sop: (id: string) => `sop-${id}`,
} as const;

export function invalidateWorkspaceTags(tags: string[]): void {
  for (const tag of new Set(tags)) {
    revalidateTag(tag);
  }
}

export interface BasicCategoryItem {
  id: string;
  name: string;
}

export interface BasicTeamMember {
  id: string;
  full_name: string | null;
  email: string | null;
  role: UserRole;
}

export interface CachedDashboardPayload {
  categories: DashboardCategory[];
  sops: DashboardSop[];
  totalTeamCount: number;
}

interface EmbeddedProfile {
  full_name: string | null;
  email: string | null;
}

interface EmbeddedCategory {
  name: string;
}

interface EmbeddedStep {
  id: string;
  step_order: number;
  title: string;
  description: string | null;
  image_path: string | null;
  image_hint?: string | null;
  narration_script?: string | null;
  callout_box?: StepCalloutBox | null;
}

interface EmbeddedQuizQuestion {
  id: string;
  question_order: number;
  question: string;
  options: unknown;
  correct_index: number;
  explanation: string | null;
}

function pickSingleRelation<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function formatAuthorLabel(
  profile: EmbeddedProfile | EmbeddedProfile[] | null | undefined,
  fallback = "Team member"
): string {
  const row = pickSingleRelation(profile);
  return row?.full_name?.trim() || row?.email?.trim() || fallback;
}

async function fetchCategories(
  client: SupabaseClient
): Promise<BasicCategoryItem[]> {
  const { data } = await client
    .from("categories")
    .select("id, name")
    .order("name", { ascending: true });

  return (data ?? []).map((cat) => ({
    id: cat.id,
    name: cat.name,
  }));
}

async function fetchCategoriesWithCounts(
  client: SupabaseClient,
  includeDrafts: boolean
): Promise<CategoryWithCount[]> {
  let sopsQuery = client.from("sops").select("category_id, status");
  if (!includeDrafts) {
    sopsQuery = sopsQuery.eq("status", "published");
  }

  const [{ data: categoriesData }, { data: sopsData }] = await Promise.all([
    client
      .from("categories")
      .select("id, name, created_at")
      .order("name", { ascending: true }),
    sopsQuery,
  ]);

  const counts = new Map<string, number>();
  for (const sop of sopsData ?? []) {
    counts.set(sop.category_id, (counts.get(sop.category_id) ?? 0) + 1);
  }

  return (categoriesData ?? []).map((cat) => ({
    id: cat.id,
    name: cat.name,
    created_at: cat.created_at,
    sop_count: counts.get(cat.id) ?? 0,
  }));
}

async function fetchDashboardPayload(
  client: SupabaseClient,
  includeDrafts: boolean
): Promise<CachedDashboardPayload> {
  let sopsQuery = client
    .from("sops")
    .select(
      "id, title, category_id, status, created_by, is_pinned, verified_at, current_version, updated_at, profiles!sops_created_by_fkey(full_name, email), sop_steps(title, description)"
    )
    .order("is_pinned", { ascending: false })
    .order("updated_at", { ascending: false });

  if (!includeDrafts) {
    sopsQuery = sopsQuery.eq("status", "published");
  }

  const [
    { data: categoriesData },
    { data: sopsData },
    { data: openFlagsData },
    { data: acksData },
    { count: teamCount },
  ] = await Promise.all([
    client
      .from("categories")
      .select("id, name")
      .order("name", { ascending: true }),
    sopsQuery,
    client.from("sop_step_flags").select("sop_id").eq("status", "open"),
    client.from("sop_acknowledgments").select("sop_id, acknowledged_version"),
    client
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("account_status", "active"),
  ]);

  const categories: DashboardCategory[] = (categoriesData ?? []).map((cat) => ({
    id: cat.id,
    name: cat.name,
  }));

  const flagCountBySop = new Map<string, number>();
  for (const flag of openFlagsData ?? []) {
    flagCountBySop.set(
      flag.sop_id,
      (flagCountBySop.get(flag.sop_id) ?? 0) + 1
    );
  }

  const versionBySop = new Map<string, number>();
  for (const rawSop of sopsData ?? []) {
    versionBySop.set(rawSop.id, rawSop.current_version ?? 1);
  }

  const ackCountBySop = new Map<string, number>();
  for (const ack of acksData ?? []) {
    const activeVersion = versionBySop.get(ack.sop_id);
    if (activeVersion !== undefined && ack.acknowledged_version === activeVersion) {
      ackCountBySop.set(ack.sop_id, (ackCountBySop.get(ack.sop_id) ?? 0) + 1);
    }
  }

  const sops: DashboardSop[] = (sopsData ?? []).map((sop) => {
    const steps =
      (sop.sop_steps as { title: string; description: string | null }[] | null) ??
      [];
    const searchableStepText = steps
      .map(
        (step) =>
          `${step.title} ${stripHtmlToPlainText(step.description ?? "")}`
      )
      .join(" ");

    return {
      id: sop.id,
      title: sop.title,
      category_id: sop.category_id,
      status: sop.status as SopStatus,
      created_by: sop.created_by,
      author_name: formatAuthorLabel(
        sop.profiles as EmbeddedProfile | EmbeddedProfile[] | null
      ),
      is_pinned: Boolean(sop.is_pinned),
      verified_at: sop.verified_at ?? null,
      current_version: sop.current_version ?? 1,
      open_flag_count: flagCountBySop.get(sop.id) ?? 0,
      ack_count: ackCountBySop.get(sop.id) ?? 0,
      updated_at: sop.updated_at,
      step_count: steps.length,
      searchable_step_text: searchableStepText,
    };
  });

  return {
    categories,
    sops,
    totalTeamCount: teamCount ?? 0,
  };
}

async function fetchSopDetail(
  client: SupabaseClient,
  sopId: string
): Promise<LoadedSop | null> {
  const [{ data: sop }, { data: quizRows }] = await Promise.all([
    client
      .from("sops")
      .select(
        "id, title, category_id, status, created_by, is_pinned, verified_at, verified_by, current_version, created_at, updated_at, categories(name), creator:profiles!sops_created_by_fkey(full_name, email), verifier:profiles!sops_verified_by_fkey(full_name, email), sop_steps(id, step_order, title, description, image_path, image_hint, narration_script, callout_box)"
      )
      .eq("id", sopId)
      .maybeSingle(),
    client
      .from("sop_quiz_questions")
      .select("id, question_order, question, options, correct_index, explanation")
      .eq("sop_id", sopId)
      .order("question_order", { ascending: true }),
  ]);

  if (!sop) return null;

  const category = pickSingleRelation(
    sop.categories as EmbeddedCategory | EmbeddedCategory[] | null
  );
  const steps = ((sop.sop_steps as EmbeddedStep[] | null) ?? [])
    .slice()
    .sort((a, b) => a.step_order - b.step_order);

  const imagePaths = steps
    .map((step) => step.image_path)
    .filter((path): path is string => Boolean(path));

  const signedUrlMap = new Map<string, string>();
  if (imagePaths.length > 0) {
    try {
      const { data: signedEntries } = await client.storage
        .from("sop-images")
        .createSignedUrls(imagePaths, 3600);

      for (const entry of signedEntries ?? []) {
        if (entry.path && entry.signedUrl) {
          signedUrlMap.set(entry.path, entry.signedUrl);
        }
      }
    } catch {
      // Render cleanly even if storage signing fails
    }
  }

  const quizQuestions = ((quizRows as EmbeddedQuizQuestion[] | null) ?? []).map(
    (q) => ({
      id: q.id,
      question_order: q.question_order,
      question: q.question,
      options: Array.isArray(q.options)
        ? q.options.filter((opt): opt is string => typeof opt === "string")
        : [],
      correct_index: q.correct_index,
      explanation: q.explanation ?? null,
    })
  );

  return {
    id: sop.id,
    title: sop.title,
    category_id: sop.category_id,
    category_name: category?.name ?? "Uncategorized",
    status: sop.status as SopStatus,
    created_by: sop.created_by,
    author_name: formatAuthorLabel(
      sop.creator as EmbeddedProfile | EmbeddedProfile[] | null
    ),
    is_pinned: Boolean(sop.is_pinned),
    verified_at: sop.verified_at ?? null,
    verified_by_name: sop.verified_by
      ? formatAuthorLabel(
          sop.verifier as EmbeddedProfile | EmbeddedProfile[] | null,
          "Manager"
        )
      : null,
    current_version: sop.current_version ?? 1,
    created_at: sop.created_at,
    updated_at: sop.updated_at,
    steps: steps.map((step) => ({
      id: step.id,
      step_order: step.step_order,
      title: step.title,
      description: step.description ?? "",
      image_path: step.image_path,
      signed_image_url: step.image_path
        ? signedUrlMap.get(step.image_path) ?? null
        : null,
      image_hint: step.image_hint ?? null,
      narration_script: step.narration_script ?? null,
      callout_box: step.callout_box ?? null,
    })),
    quizQuestions,
  };
}

async function fetchTeamMembersBasic(
  client: SupabaseClient
): Promise<BasicTeamMember[]> {
  const { data } = await client
    .from("profiles")
    .select("id, full_name, email, role")
    .eq("account_status", "active")
    .order("created_at", { ascending: true });

  return (data ?? []).map((row) => ({
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    role: row.role as UserRole,
  }));
}

const getCachedCategoriesAdmin = unstable_cache(
  async () => fetchCategories(createAdminClient()),
  ["workspace-categories-list"],
  { revalidate: 300, tags: [CACHE_TAGS.categories] }
);

const getCachedCategoriesWithCountsAdmin = unstable_cache(
  async (scope: "all" | "published") =>
    fetchCategoriesWithCounts(createAdminClient(), scope === "all"),
  ["workspace-categories-with-counts"],
  { revalidate: 120, tags: [CACHE_TAGS.categories, CACHE_TAGS.sops] }
);

const getCachedDashboardAdmin = unstable_cache(
  async (scope: "all" | "published") =>
    fetchDashboardPayload(createAdminClient(), scope === "all"),
  ["workspace-dashboard-payload"],
  {
    revalidate: 120,
    tags: [
      CACHE_TAGS.categories,
      CACHE_TAGS.sops,
      CACHE_TAGS.flags,
      CACHE_TAGS.acks,
      CACHE_TAGS.teamCount,
    ],
  }
);

const getCachedTeamBasicAdmin = unstable_cache(
  async () => fetchTeamMembersBasic(createAdminClient()),
  ["workspace-team-members-basic"],
  { revalidate: 300, tags: [CACHE_TAGS.teamCount] }
);

export async function getCachedCategories(): Promise<BasicCategoryItem[]> {
  if (!isServiceRoleConfigured()) {
    const supabase = await createClient();
    return fetchCategories(supabase);
  }
  return getCachedCategoriesAdmin();
}

export async function getCachedCategoriesWithCounts(
  includeDrafts: boolean
): Promise<CategoryWithCount[]> {
  if (!isServiceRoleConfigured()) {
    const supabase = await createClient();
    return fetchCategoriesWithCounts(supabase, includeDrafts);
  }
  return getCachedCategoriesWithCountsAdmin(includeDrafts ? "all" : "published");
}

export async function getCachedDashboardData(
  includeDrafts: boolean
): Promise<CachedDashboardPayload> {
  if (!isServiceRoleConfigured()) {
    const supabase = await createClient();
    return fetchDashboardPayload(supabase, includeDrafts);
  }
  return getCachedDashboardAdmin(includeDrafts ? "all" : "published");
}

export async function getCachedSopDetail(
  sopId: string
): Promise<LoadedSop | null> {
  if (!isServiceRoleConfigured()) {
    const supabase = await createClient();
    return fetchSopDetail(supabase, sopId);
  }

  const readCachedSop = unstable_cache(
    async () => fetchSopDetail(createAdminClient(), sopId),
    ["workspace-sop-detail", sopId],
    {
      revalidate: 2400, // 40 minutes (< 60-minute signed URL TTL)
      tags: [CACHE_TAGS.sops, CACHE_TAGS.sop(sopId)],
    }
  );
  return readCachedSop();
}

async function fetchPublishedSopCorpus(
  client: SupabaseClient
): Promise<AskAiCorpusItem[]> {
  const { data } = await client
    .from("sops")
    .select(
      "id, title, categories(name), sop_steps(step_order, title, description)"
    )
    .eq("status", "published")
    .order("updated_at", { ascending: false })
    .limit(60);

  return (data ?? []).map((row) => {
    const cat = pickSingleRelation(
      row.categories as EmbeddedCategory | EmbeddedCategory[] | null
    );
    const steps = (
      (row.sop_steps as {
        step_order: number;
        title: string;
        description: string | null;
      }[] | null) ?? []
    )
      .slice()
      .sort((a, b) => a.step_order - b.step_order)
      .map((st, idx) => ({
        stepOrder: idx + 1,
        title: st.title,
        descriptionPlain: stripHtmlToPlainText(st.description ?? ""),
      }));

    return {
      id: row.id,
      title: row.title,
      categoryName: cat?.name ?? "Uncategorized",
      steps,
    };
  });
}

const getCachedPublishedCorpusAdmin = unstable_cache(
  async () => fetchPublishedSopCorpus(createAdminClient()),
  ["workspace-published-sop-corpus"],
  {
    revalidate: 180,
    tags: [CACHE_TAGS.sops, CACHE_TAGS.categories],
  }
);

export async function getCachedTeamMembersBasic(): Promise<BasicTeamMember[]> {
  if (!isServiceRoleConfigured()) {
    const supabase = await createClient();
    return fetchTeamMembersBasic(supabase);
  }
  return getCachedTeamBasicAdmin();
}

export async function getCachedPublishedSopCorpus(): Promise<AskAiCorpusItem[]> {
  if (!isServiceRoleConfigured()) {
    const supabase = await createClient();
    return fetchPublishedSopCorpus(supabase);
  }
  return getCachedPublishedCorpusAdmin();
}
