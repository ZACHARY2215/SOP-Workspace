import { RunsClient } from "@/components/runs/runs-client";
import { canCreateOrEditSop } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { fetchRunsListPayload } from "@/lib/runs/queries";

export const dynamic = "force-dynamic";

export default async function RunsPage() {
  const { userId, profile } = await requireAuthenticatedProfile();
  const isManagerOrCeo = canCreateOrEditSop(profile.role);

  const initialData = await fetchRunsListPayload({
    viewerId: userId,
    isManagerOrCeo,
  });

  return (
    <RunsClient
      initialData={initialData}
      viewerId={userId}
      isManagerOrCeo={isManagerOrCeo}
    />
  );
}
