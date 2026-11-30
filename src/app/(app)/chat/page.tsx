import { ChatScreen } from "@/components/chat/ChatScreen";
import { requirePair } from "@/server/auth/guard";

export const metadata = { title: "Chat" };

export default async function ChatPage() {
  const { me, partner } = await requirePair();
  return (
    <ChatScreen
      me={{ id: me.id, displayName: me.displayName }}
      partner={partner ? { id: partner.id, displayName: partner.displayName, avatarId: partner.avatarId } : null}
    />
  );
}
