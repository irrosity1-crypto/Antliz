import { CallManager } from "@/components/call/CallManager";
import { BottomNav } from "@/components/shell/BottomNav";
import { requirePair } from "@/server/auth/guard";
import { db } from "@/server/db";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { me, partner } = await requirePair();
  const unread = partner
    ? await db.message.count({ where: { authorId: partner.id, seq: { gt: me.chatReadSeq }, deletedAt: null } })
    : 0;
  return (
    <div className="min-h-dvh">
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pb-32 pt-safe">{children}</main>
      <BottomNav unread={unread} />
      {partner && <CallManager partnerName={partner.displayName} partnerAvatarId={partner.avatarId} />}
    </div>
  );
}
