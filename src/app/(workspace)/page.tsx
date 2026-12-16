import { Suspense } from "react";
import DashboardLoading from "@/app/(workspace)/loading";
import {
  DashboardFeed,
  type DashboardCategory,
  type DashboardSop,
} from "@/components/dashboard/dashboard-feed";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { stripHtmlToPlainText } from "@/lib/sops/rich-text";
import { createClient } from "@/lib/supabase/server";
import type { SopStatus } from "@/lib/types/database";

interface EmbeddedProfile {
  full_name: string | null;
  email: string | null;
}

interface RawSopRow {
  id: string;
  title: string;
  category_id: string;
  status: SopStatus;
  created_by: string | null;
  updated_at: string;
  profiles: EmbeddedProfile | EmbeddedProfile[] | null;
  sop_steps: { title: string; description: string | null }[] | null;
}

function resolveAuthorName(
  profiles: EmbeddedProfile | EmbeddedProfile[] | null
): string {
  const profile = Array.isArray(profiles) ? profiles[0] : profiles;
  return (
    profile?.full_name?.trim() || profile?.email?.trim() || "Team member"
  );
}

async function DashboardDataLoader() {
  const { userId, profile } = await requireAuthenticatedProfile();
  const supabase = await createClient();

  const [{ data: categoriesData }, { data: sopsData }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name")
      .order("name", { ascending: true }),
    supabase
      .from("sops")
      .select(
        "id, title, category_id, status, created_by, updated_at, profiles(full_name, email), sop_steps(title, description)"
      )
      .order("updated_at", { ascending: false }),
  ]);

  const categories: DashboardCategory[] = (categoriesData ?? []).map((cat) => ({
    id: cat.id,
    name: cat.name,
  }));

  const sops: DashboardSop[] = ((sopsData ?? []) as RawSopRow[]).map((sop) => {
    const steps = sop.sop_steps ?? [];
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
      status: sop.status,
      created_by: sop.created_by,
      author_name: resolveAuthorName(sop.profiles),
      updated_at: sop.updated_at,
      step_count: steps.length,
      searchable_step_text: searchableStepText,
    };
  });

  return (
    <DashboardFeed
      categories={categories}
      initialSops={sops}
      currentUserId={userId}
      userRole={profile.role}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardDataLoader />
    </Suspense>
  );
}
