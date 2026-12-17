import { notFound } from "next/navigation";
import { RunDetailClient } from "@/components/runs/run-detail-client";
import { canCreateOrEditSop } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { fetchRunDetailPayload } from "@/lib/runs/queries";

export const dynamic = "force-dynamic";

interface RunDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function RunDetailPage({ params }: RunDetailPageProps) {
  const { id } = await params;
  const { userId, profile } = await requireAuthenticatedProfile();
  const isManagerOrCeo = canCreateOrEditSop(profile.role);

  const run = await fetchRunDetailPayload({
    runId: id,
    viewerId: userId,
    isManagerOrCeo,
  });

  if (!run) {
    notFound();
  }

  const defaultSignoffName = profile.full_name?.trim() || profile.email || "";

  return (
    <RunDetailClient
      initialRun={run}
      defaultSignoffName={defaultSignoffName}
    />
  );
}
