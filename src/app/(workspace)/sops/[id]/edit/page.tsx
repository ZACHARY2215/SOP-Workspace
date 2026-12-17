import { notFound, redirect } from "next/navigation";
import { SopBuilder } from "@/components/sops/sop-builder";
import { canEditSopRecord, canPublishSop } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getCachedCategories } from "@/lib/cache/workspace-cache";
import { isGeminiConfigured } from "@/lib/sops/ai-generator";
import { getSopWithSignedImages } from "@/lib/sops/queries";

interface EditSopPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditSopPage({ params }: EditSopPageProps) {
  const { id } = await params;
  const { userId, profile } = await requireAuthenticatedProfile();

  const [categories, sop] = await Promise.all([
    getCachedCategories(),
    getSopWithSignedImages(id, profile.role, userId),
  ]);

  if (!sop) {
    notFound();
  }

  if (!canEditSopRecord(profile.role, sop.status, sop.created_by, userId)) {
    redirect(`/sops/${id}`);
  }

  return (
    <SopBuilder
      categories={categories}
      initialSop={sop}
      canPublish={canPublishSop(profile.role)}
      geminiConfigured={isGeminiConfigured()}
    />
  );
}
