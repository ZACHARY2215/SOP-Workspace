import { CategoriesManager } from "@/components/categories/categories-manager";
import { canCreateOrEditSop, canManageCategories } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getCachedCategoriesWithCounts } from "@/lib/cache/workspace-cache";

export default async function CategoriesPage() {
  const { profile } = await requireAuthenticatedProfile();
  const initialCategories = await getCachedCategoriesWithCounts(
    canCreateOrEditSop(profile.role)
  );

  return (
    <CategoriesManager
      initialCategories={initialCategories}
      canManage={canManageCategories(profile.role)}
    />
  );
}
