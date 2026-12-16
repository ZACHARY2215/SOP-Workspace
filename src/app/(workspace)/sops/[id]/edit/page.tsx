import { notFound, redirect } from "next/navigation";
import { SopBuilder } from "@/components/sops/sop-builder";
import { canCreateOrEditSop } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getCachedCategories } from "@/lib/cache/workspace-cache";
import { getSopWithSignedImages } from "@/lib/sops/queries";

interface EditSopPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditSopPage({ params }: EditSopPageProps) {
  const { id } = await params;
  const { profile } = await requireAuthenticatedProfile();

  if (!canCreateOrEditSop(profile.role)) {
    redirect(`/sops/${id}`);
  }

  const [categories, sop] = await Promise.all([
    getCachedCategories(),
    getSopWithSignedImages(id, profile.role),
  ]);

  if (!sop) {
    notFound();
  }

  return <SopBuilder categories={categories} initialSop={sop} />;
}
