import { redirect } from "next/navigation";
import { SopBuilder } from "@/components/sops/sop-builder";
import { canCreateOrEditSop } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getCachedCategories } from "@/lib/cache/workspace-cache";

export default async function NewSopPage() {
  const { profile } = await requireAuthenticatedProfile();
  if (!canCreateOrEditSop(profile.role)) {
    redirect("/");
  }

  const categories = await getCachedCategories();
  return <SopBuilder categories={categories} />;
}
