import { AppShell } from "@/components/layout/app-shell";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export default async function WorkspaceLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { profile } = await requireAuthenticatedProfile();
  const supabase = await createClient();

  const { count } = await supabase
    .from("categories")
    .select("*", { count: "exact", head: true });

  return (
    <AppShell profile={profile} categoryCount={count ?? 0}>
      {children}
    </AppShell>
  );
}
