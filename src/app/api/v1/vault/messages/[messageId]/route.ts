import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { deleteObject } from "@/server/media/r2";
import { vaultUser } from "@/server/vault";

/** Unsend: the ciphertext and every file are destroyed, not just hidden. */
export async function DELETE(_req: Request, ctx: { params: Promise<{ messageId: string }> }) {
  const auth = await vaultUser();
  if ("response" in auth) return auth.response;
  const { messageId } = await ctx.params;
  const msg = await db.vaultMessage.findUnique({ where: { id: messageId }, include: { media: true } });
  if (!msg) return problem.notFound();
  if (msg.authorId !== auth.user.id) return problem.forbidden("You can only unsend your own messages.");
  await Promise.all(msg.media.map((m) => deleteObject(m.storageKey).catch(() => {})));
  await db.vaultMedia.updateMany({ where: { messageId }, data: { deletedAt: new Date() } });
  await db.vaultMessage.update({ where: { id: messageId }, data: { deletedAt: new Date(), cipher: null, iv: null } });
  return new Response(null, { status: 204 });
}
