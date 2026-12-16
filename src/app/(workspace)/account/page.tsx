import { AccountSettings } from "@/components/account/account-settings";
import { requireAuthenticatedProfile } from "@/lib/auth/session";

export default async function AccountPage() {
  const { profile } = await requireAuthenticatedProfile();
  return <AccountSettings profile={profile} />;
}
