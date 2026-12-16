import { AppShell } from "@/components/layout/app-shell";
import type {
  CommandCategoryItem,
  CommandSopItem,
} from "@/components/layout/command-palette";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { SopStatus } from "@/lib/types/database";

export default async function WorkspaceLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { profile } = await requireAuthenticatedProfile();
  const supabase = await createClient();

  const [{ data: categoriesData }, { data: sopsData }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name")
      .order("name", { ascending: true }),
    supabase
      .from("sops")
      .select("id, title, category_id, status")
      .order("updated_at", { ascending: false })
      .limit(100),
  ]);

  const commandCategories: CommandCategoryItem[] = (categoriesData ?? []).map(
    (c) => ({
      id: c.id,
      name: c.name,
    })
  );

  const catNameById = new Map(commandCategories.map((c) => [c.id, c.name]));

  const commandSops: CommandSopItem[] = (sopsData ?? []).map((s) => ({
    id: s.id,
    title: s.title,
    category_name: catNameById.get(s.category_id) ?? "Uncategorized",
    status: s.status as SopStatus,
  }));

  return (
    <AppShell
      profile={profile}
      categoryCount={commandCategories.length}
      totalSopCount={commandSops.length}
      commandSops={commandSops}
      commandCategories={commandCategories}
    >
      {children}
    </AppShell>
  );
}
