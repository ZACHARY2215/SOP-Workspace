import { Suspense } from "react";
import ChatLoading from "@/app/(workspace)/chat/loading";
import { TeamChatWorkspace } from "@/components/chat/team-chat-workspace";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getInitialChatWorkspaceData } from "@/lib/chat/queries";

interface ChatPageProps {
  searchParams: Promise<{ channel?: string }>;
}

async function ChatLoader({
  requestedChannelId,
}: {
  requestedChannelId?: string;
}) {
  const { userId, profile } = await requireAuthenticatedProfile();
  const initialData = await getInitialChatWorkspaceData(
    userId,
    profile.role,
    requestedChannelId
  );

  return <TeamChatWorkspace initialData={initialData} />;
}

export default async function ChatPage({ searchParams }: ChatPageProps) {
  const { channel } = await searchParams;
  return (
    <Suspense fallback={<ChatLoading />}>
      <ChatLoader requestedChannelId={channel} />
    </Suspense>
  );
}
