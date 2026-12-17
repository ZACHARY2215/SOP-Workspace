import { Suspense } from "react";
import DashboardLoading from "@/app/(workspace)/loading";
import {
  DashboardFeed,
  type DashboardSop,
} from "@/components/dashboard/dashboard-feed";
import { canCreateOrEditSop } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getCachedDashboardData } from "@/lib/cache/workspace-cache";
import { stripHtmlToPlainText } from "@/lib/sops/rich-text";
import { createClient } from "@/lib/supabase/server";
import type { SopStatus } from "@/lib/types/database";

async function DashboardDataLoader() {
  const { userId, profile } = await requireAuthenticatedProfile();
  const supabase = await createClient();
  const isEditor = canCreateOrEditSop(profile.role);

  const [
    { categories, sops: cachedSops, totalTeamCount },
    { data: bookmarksData },
    { data: workerDraftRows },
  ] = await Promise.all([
    getCachedDashboardData(isEditor),
    supabase.from("sop_bookmarks").select("sop_id").eq("user_id", userId),
    !isEditor
      ? supabase
          .from("sops")
          .select(
            "id, title, category_id, status, created_by, is_pinned, verified_at, current_version, updated_at, sop_steps(title, description)"
          )
          .eq("created_by", userId)
          .eq("status", "draft")
          .order("updated_at", { ascending: false })
      : Promise.resolve({ data: null }),
  ]);

  let sops = cachedSops;
  if (workerDraftRows && workerDraftRows.length > 0) {
    const existingIds = new Set(cachedSops.map((s) => s.id));
    const authorLabel =
      profile.full_name?.trim() || profile.email?.trim() || "You";

    const extraDrafts: DashboardSop[] = workerDraftRows
      .filter((d) => !existingIds.has(d.id))
      .map((d) => {
        const steps =
          (d.sop_steps as { title: string; description: string | null }[] | null) ??
          [];
        return {
          id: d.id,
          title: d.title,
          category_id: d.category_id,
          status: d.status as SopStatus,
          created_by: d.created_by,
          author_name: authorLabel,
          is_pinned: Boolean(d.is_pinned),
          verified_at: d.verified_at ?? null,
          current_version: d.current_version ?? 1,
          open_flag_count: 0,
          ack_count: 0,
          updated_at: d.updated_at,
          step_count: steps.length,
          searchable_step_text: steps
            .map(
              (s) =>
                `${s.title} ${stripHtmlToPlainText(s.description ?? "")}`
            )
            .join(" "),
        };
      });

    sops = [...extraDrafts, ...cachedSops];
  }

  const initialBookmarkedIds = (bookmarksData ?? []).map((b) => b.sop_id);

  return (
    <DashboardFeed
      categories={categories}
      initialSops={sops}
      initialBookmarkedIds={initialBookmarkedIds}
      totalTeamCount={totalTeamCount}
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
