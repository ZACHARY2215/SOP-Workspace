import {
  CategoriesManager,
  type CategoryWithCount,
} from "@/components/categories/categories-manager";
import { canManageCategories } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

interface RawCategoryRow {
  id: string;
  name: string;
  created_at: string;
  sops: { count: number }[] | { count: number } | null;
}

function resolveSopCount(
  relation: { count: number }[] | { count: number } | null
): number {
  if (!relation) return 0;
  if (Array.isArray(relation)) {
    return relation[0]?.count ?? 0;
  }
  return relation.count ?? 0;
}

export default async function CategoriesPage() {
  const { profile } = await requireAuthenticatedProfile();
  const supabase = await createClient();

  const { data: categoriesData } = await supabase
    .from("categories")
    .select("id, name, created_at, sops(count)")
    .order("name", { ascending: true });

  const initialCategories: CategoryWithCount[] = (
    (categoriesData ?? []) as RawCategoryRow[]
  ).map((cat) => ({
    id: cat.id,
    name: cat.name,
    created_at: cat.created_at,
    sop_count: resolveSopCount(cat.sops),
  }));

  return (
    <CategoriesManager
      initialCategories={initialCategories}
      canManage={canManageCategories(profile.role)}
    />
  );
}
