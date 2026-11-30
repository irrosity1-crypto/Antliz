import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { headObject } from "@/server/media/r2";
import { vaultUser } from "@/server/vault";

export async function POST(_req: Request, ctx: { params: Promise<{ mediaId: string }> }) {
  const auth = await vaultUser();
  if ("response" in auth) return auth.response;
  const { mediaId } = await ctx.params;
  const media = await db.vaultMedia.findFirst({ where: { id: mediaId, ownerId: auth.user.id, deletedAt: null } });
  if (!media) return problem.notFound();
  const head = await headObject(media.storageKey);
  if (!head || head.sizeBytes === 0) return problem.badRequest("The file never arrived. Try again.");
  await db.vaultMedia.update({ where: { id: mediaId }, data: { status: "READY", sizeBytes: head.sizeBytes } });
  return Response.json({ ok: true });
}
