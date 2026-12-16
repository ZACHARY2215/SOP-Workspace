import { Suspense } from "react";
import DashboardLoading from "@/app/(workspace)/loading";
import { DashboardFeed } from "@/components/dashboard/dashboard-feed";
import { canCreateOrEditSop } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getCachedDashboardData } from "@/lib/cache/workspace-cache";

async function DashboardDataLoader() {
  const { userId, profile } = await requireAuthenticatedProfile();
  const { categories, sops, totalTeamCount } = await getCachedDashboardData(
    canCreateOrEditSop(profile.role)
  );

  return (
    <DashboardFeed
      categories={categories}
      initialSops={sops}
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
