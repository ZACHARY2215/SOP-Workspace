import { TracksClient } from "@/components/tracks/tracks-client";
import { canCreateOrEditSop } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { fetchTracksPayload } from "@/lib/tracks/queries";

export const dynamic = "force-dynamic";

export default async function TrainingTracksPage() {
  const { userId, profile } = await requireAuthenticatedProfile();
  const isManagerOrCeo = canCreateOrEditSop(profile.role);

  const initialData = await fetchTracksPayload({
    viewerId: userId,
    viewerRole: profile.role,
    isManagerOrCeo,
  });

  return (
    <TracksClient
      initialData={initialData}
      isManagerOrCeo={isManagerOrCeo}
    />
  );
}
