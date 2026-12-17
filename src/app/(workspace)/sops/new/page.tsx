import { redirect } from "next/navigation";
import { SopBuilder } from "@/components/sops/sop-builder";
import { canAuthorDraftSop, canPublishSop } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getCachedCategories } from "@/lib/cache/workspace-cache";
import { isGeminiConfigured } from "@/lib/sops/ai-generator";

export default async function NewSopPage() {
  const { profile } = await requireAuthenticatedProfile();
  if (!canAuthorDraftSop(profile.role)) {
    redirect("/");
  }

  const categories = await getCachedCategories();
  return (
    <SopBuilder
      categories={categories}
      canPublish={canPublishSop(profile.role)}
      geminiConfigured={isGeminiConfigured()}
    />
  );
}
