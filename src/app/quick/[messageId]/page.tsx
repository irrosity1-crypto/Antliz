import { notFound } from "next/navigation";
import { QuickReply } from "@/components/quick/QuickReply";
import { requirePair } from "@/server/auth/guard";
import { findMessage, toDto } from "@/server/chat/service";
import { APP_NAME } from "@/lib/brand";

export const metadata = { title: APP_NAME };
export const dynamic = "force-dynamic";

/**
 * The small screen a chat notification opens: their message, a player for a
 * voice note, and a box to answer, without loading the whole chat. Only the
 * normal chat ever lands here; vault messages live in another table entirely.
 */
export default async function Quick({ params, searchParams }: {
  params: Promise<{ messageId: string }>;
  searchParams: Promise<{ play?: string; reply?: string }>;
}) {
  const { me, partner } = await requirePair();
  const { messageId } = await params;
  const { play, reply } = await searchParams;
  const row = await findMessage(messageId);
  if (!row) notFound();
  return (
    <QuickReply
      message={toDto(row)}
      myId={me.id}
      partnerName={partner?.displayName ?? "them"}
      autoPlay={play === "1"}
      focusReply={reply === "1"}
    />
  );
}
