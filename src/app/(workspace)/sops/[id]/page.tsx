import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SopReader } from "@/components/sops/sop-reader";
import { canDeleteSop, canEditSopRecord } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import {
  getSopWithSignedImages,
  getSopWorkspaceExtras,
} from "@/lib/sops/queries";

interface SopPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: SopPageProps): Promise<Metadata> {
  const { id } = await params;
  const { userId, profile } = await requireAuthenticatedProfile();
  const sop = await getSopWithSignedImages(id, profile.role, userId);

  if (!sop) {
    return { title: "SOP Not Found" };
  }

  return {
    title: sop.title,
    description: `${sop.category_name} · v${sop.current_version} · ${sop.steps.length} ${sop.steps.length === 1 ? "step" : "steps"}`,
  };
}

export default async function SopPage({ params }: SopPageProps) {
  const { id } = await params;
  const { userId, profile } = await requireAuthenticatedProfile();
  const sop = await getSopWithSignedImages(id, profile.role, userId);

  if (!sop) {
    notFound();
  }

  const canEdit = canEditSopRecord(
    profile.role,
    sop.status,
    sop.created_by,
    userId
  );
  const canDelete = canDeleteSop(
    profile.role,
    sop.created_by,
    userId,
    sop.status
  );

  const extras = await getSopWorkspaceExtras(
    id,
    userId,
    profile.role,
    sop.current_version,
    canEdit
  );

  return (
    <SopReader
      sop={sop}
      extras={extras}
      canEdit={canEdit}
      canDelete={canDelete}
      userRole={profile.role}
      userDisplayName={profile.full_name?.trim() || profile.email || ""}
    />
  );
}
