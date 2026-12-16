import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SopReader } from "@/components/sops/sop-reader";
import { canCreateOrEditSop, canDeleteSop } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getSopWithSignedImages } from "@/lib/sops/queries";

interface SopPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: SopPageProps): Promise<Metadata> {
  const { id } = await params;
  const sop = await getSopWithSignedImages(id);

  if (!sop) {
    return { title: "SOP Not Found" };
  }

  return {
    title: sop.title,
    description: `${sop.category_name} · ${sop.steps.length} ${sop.steps.length === 1 ? "step" : "steps"}`,
  };
}

export default async function SopPage({ params }: SopPageProps) {
  const { id } = await params;
  const { userId, profile } = await requireAuthenticatedProfile();
  const sop = await getSopWithSignedImages(id);

  if (!sop) {
    notFound();
  }

  return (
    <SopReader
      sop={sop}
      canEdit={canCreateOrEditSop(profile.role)}
      canDelete={canDeleteSop(profile.role, sop.created_by, userId)}
    />
  );
}
