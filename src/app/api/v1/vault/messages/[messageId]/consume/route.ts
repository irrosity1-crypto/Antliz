import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { deleteObject } from "@/server/media/r2";
import { sendPush } from "@/server/push";
import { vaultUser } from "@/server/vault";

/** View once: the recipient has opened it, so it is destroyed for both of you. */
export async function POST(_req: Request, ctx: { params: Promise<{ messageId: string }> }) {
  const auth = await vaultUser();
  if ("response" in auth) return auth.response;
  const { messageId } = await ctx.params;
  const msg = await db.vaultMessage.findUnique({ where: { id: messageId }, include: { media: true } });
  if (!msg || !msg.viewOnce) return problem.notFound();
  if (msg.authorId === auth.user.id) return problem.forbidden("Only the person it was sent to can open it.");
  if (msg.consumedAt) return new Response(null, { status: 204 });
  await Promise.all(msg.media.map((m) => deleteObject(m.storageKey).catch(() => {})));
  await db.vaultMedia.updateMany({ where: { messageId }, data: { deletedAt: new Date() } });
  await db.vaultMessage.update({ where: { id: messageId }, data: { consumedAt: new Date(), cipher: null, iv: null } });
  void sendPush(msg.authorId, { title: `🔥 ${auth.user.displayName} opened your view-once`, body: "It's gone now, for both of you.", url: "/vault", tag: "vault" });
  return new Response(null, { status: 204 });
}
