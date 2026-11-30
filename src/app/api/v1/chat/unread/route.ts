import { apiUser, partnerOf } from "@/server/auth/guard";
import { db } from "@/server/db";

/** How many of their chat messages you haven't seen yet: the tab bar badge. */
export async function GET() {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const me = auth.user;
  const partner = await partnerOf(me.id);
  const unread = partner
    ? await db.message.count({ where: { authorId: partner.id, seq: { gt: me.chatReadSeq }, deletedAt: null } })
    : 0;
  return Response.json({ unread }, { headers: { "Cache-Control": "no-store" } });
}
