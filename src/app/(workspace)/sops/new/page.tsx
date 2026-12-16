import { redirect } from "next/navigation";
import { SopBuilder } from "@/components/sops/sop-builder";
import { canCreateOrEditSop } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export default async function NewSopPage() {
  const { profile } = await requireAuthenticatedProfile();
  if (!canCreateOrEditSop(profile.role)) {
    redirect("/");
  }

  const supabase = await createClient();
  const { data: categories } = await supabase
    .from("categories")
    .select("id, name")
    .order("name", { ascending: true });

  return <SopBuilder categories={categories ?? []} />;
}
