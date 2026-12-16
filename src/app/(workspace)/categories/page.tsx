import {
  CategoriesManager,
  type CategoryWithCount,
} from "@/components/categories/categories-manager";
import { canManageCategories } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export default async function CategoriesPage() {
  const { profile } = await requireAuthenticatedProfile();
  const supabase = await createClient();

  const [{ data: categoriesData }, { data: sopsData }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, created_at")
      .order("name", { ascending: true }),
    supabase.from("sops").select("id, category_id"),
  ]);

  const countByCategory = new Map<string, number>();
  for (const sop of sopsData ?? []) {
    countByCategory.set(
      sop.category_id,
      (countByCategory.get(sop.category_id) ?? 0) + 1
    );
  }

  const initialCategories: CategoryWithCount[] = (categoriesData ?? []).map(
    (cat) => ({
      id: cat.id,
      name: cat.name,
      created_at: cat.created_at,
      sop_count: countByCategory.get(cat.id) ?? 0,
    })
  );

  return (
    <CategoriesManager
      initialCategories={initialCategories}
      canManage={canManageCategories(profile.role)}
    />
  );
}
