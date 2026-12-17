import type { Metadata } from "next";
import { HelpCenterClient } from "@/components/help/help-center-client";
import { requireAuthenticatedProfile } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Help & Guide",
  description:
    "Step-by-step guide, FAQs, keyboard shortcuts, and role permissions for SOP Workspace.",
};

export default async function HelpPage() {
  const { profile } = await requireAuthenticatedProfile();
  return <HelpCenterClient userRole={profile.role} />;
}
