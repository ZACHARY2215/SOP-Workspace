import { redirect } from "next/navigation";
import { OpsHubClient } from "@/components/ops/ops-hub-client";
import { canCreateOrEditSop } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { fetchOpsHubPayload } from "@/lib/ops/queries";

export const dynamic = "force-dynamic";

export default async function OpsHubPage() {
  const { profile } = await requireAuthenticatedProfile();

  if (!canCreateOrEditSop(profile.role)) {
    redirect("/");
  }

  const initialData = await fetchOpsHubPayload();

  return <OpsHubClient initialData={initialData} />;
}
