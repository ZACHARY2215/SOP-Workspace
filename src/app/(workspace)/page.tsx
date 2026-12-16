import { Suspense } from "react";
import DashboardLoading from "@/app/(workspace)/loading";
import { DashboardFeed } from "@/components/dashboard/dashboard-feed";
import { canCreateOrEditSop } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getCachedDashboardData } from "@/lib/cache/workspace-cache";
import { createClient } from "@/lib/supabase/server";

async function DashboardDataLoader() {
  const { userId, profile } = await requireAuthenticatedProfile();
  const supabase = await createClient();

  const [{ categories, sops, totalTeamCount }, { data: bookmarksData }] =
    await Promise.all([
      getCachedDashboardData(canCreateOrEditSop(profile.role)),
      supabase.from("sop_bookmarks").select("sop_id").eq("user_id", userId),
    ]);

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
