import { z } from "zod";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { sendPush } from "@/server/push";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";

/** Set, replace, or (same emoji again / empty) remove your one reaction. */
export async function POST(req: Request, ctx: { params: Promise<{ messageId: string }> }) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const { messageId } = await ctx.params;
  const parsed = z.object({ emoji: z.string().max(32) }).safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);

  const msg = await db.message.findUnique({ where: { id: messageId } });
  if (!msg || msg.deletedAt) return problem.notFound();
  const key = { messageId_userId: { messageId, userId: auth.user.id } };
  const existing = await db.reaction.findUnique({ where: key });

  if (!parsed.data.emoji || existing?.emoji === parsed.data.emoji) {
    if (existing) await db.reaction.delete({ where: key });
  } else {
    if (msg.authorId !== auth.user.id) {
      const partner = await partnerOf(auth.user.id);
      const what = msg.body ? `"${msg.body.slice(0, 60)}"` : "your photo";
      void sendPush(partner?.id, { title: `${auth.user.displayName} reacted ${parsed.data.emoji}`, body: `to ${what}`, url: "/chat", tag: "reaction" });
    }
    await db.reaction.upsert({
      where: key,
      create: { messageId, userId: auth.user.id, emoji: parsed.data.emoji },
      update: { emoji: parsed.data.emoji },
    });
  }
  // Touch the message so the other phone's poll sees the change.
  await db.message.update({ where: { id: messageId }, data: { updatedAt: new Date() } });
  return new Response(null, { status: 204 });
}
