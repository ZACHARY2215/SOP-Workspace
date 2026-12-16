import { notFound, redirect } from "next/navigation";
import { SopBuilder } from "@/components/sops/sop-builder";
import { canCreateOrEditSop } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getSopWithSignedImages } from "@/lib/sops/queries";
import { createClient } from "@/lib/supabase/server";

interface EditSopPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditSopPage({ params }: EditSopPageProps) {
  const { id } = await params;
  const { profile } = await requireAuthenticatedProfile();

  if (!canCreateOrEditSop(profile.role)) {
    redirect(`/sops/${id}`);
  }

  const supabase = await createClient();
  const [{ data: categories }, sop] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name")
      .order("name", { ascending: true }),
    getSopWithSignedImages(id),
  ]);

  if (!sop) {
    notFound();
  }

  return <SopBuilder categories={categories ?? []} initialSop={sop} />;
}
