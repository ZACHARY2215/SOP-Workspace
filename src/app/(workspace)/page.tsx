import {
  DashboardFeed,
  type DashboardCategory,
  type DashboardSop,
} from "@/components/dashboard/dashboard-feed";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { SopStatus } from "@/lib/types/database";

interface RawSopRow {
  id: string;
  title: string;
  category_id: string;
  status: SopStatus;
  created_by: string | null;
  updated_at: string;
  sop_steps: { title: string; description: string | null }[] | null;
}

export default async function DashboardPage() {
  const { userId, profile } = await requireAuthenticatedProfile();
  const supabase = await createClient();

  const [{ data: categoriesData }, { data: sopsData }, { data: profilesData }] =
    await Promise.all([
      supabase
        .from("categories")
        .select("id, name")
        .order("name", { ascending: true }),
      supabase
        .from("sops")
        .select(
          "id, title, category_id, status, created_by, updated_at, sop_steps(title, description)"
        )
        .order("updated_at", { ascending: false }),
      supabase.from("profiles").select("id, full_name, email"),
    ]);

  const authorMap = new Map<string, string>();
  for (const author of profilesData ?? []) {
    const label =
      author.full_name?.trim() || author.email?.trim() || "Team member";
    authorMap.set(author.id, label);
  }

  const categories: DashboardCategory[] = (categoriesData ?? []).map((cat) => ({
    id: cat.id,
    name: cat.name,
  }));

  const sops: DashboardSop[] = ((sopsData ?? []) as RawSopRow[]).map((sop) => {
    const steps = sop.sop_steps ?? [];
    const searchableStepText = steps
      .map((step) => `${step.title} ${step.description ?? ""}`)
      .join(" ");

    return {
      id: sop.id,
      title: sop.title,
      category_id: sop.category_id,
      status: sop.status,
      created_by: sop.created_by,
      author_name: sop.created_by
        ? authorMap.get(sop.created_by) ?? "Team member"
        : "Team member",
      updated_at: sop.updated_at,
      step_count: steps.length,
      searchable_step_text: searchableStepText,
    };
  });

  return (
    <DashboardFeed
      categories={categories}
      initialSops={sops}
      currentUserId={userId}
      userRole={profile.role}
    />
  );
}
