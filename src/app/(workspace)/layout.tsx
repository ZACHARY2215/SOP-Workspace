import { AppShell } from "@/components/layout/app-shell";
import { requireAuthenticatedProfile } from "@/lib/auth/session";

export const preferredRegion = "lhr1";

export default async function WorkspaceLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { profile } = await requireAuthenticatedProfile();

  return <AppShell profile={profile}>{children}</AppShell>;
}
