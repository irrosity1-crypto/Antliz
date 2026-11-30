import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { presignView } from "@/server/media/r2";
import { vaultUser } from "@/server/vault";

/** A short-lived link to the encrypted bytes. Useless without the key. */
export async function GET(_req: Request, ctx: { params: Promise<{ mediaId: string }> }) {
  const auth = await vaultUser();
  if ("response" in auth) return auth.response;
  const { mediaId } = await ctx.params;
  const media = await db.vaultMedia.findFirst({
    where: { id: mediaId, status: "READY", deletedAt: null },
    include: { message: true },
  });
  if (!media) return problem.notFound("This is gone.");
  const msg = media.message;
  if (msg?.consumedAt || msg?.deletedAt) return problem.notFound("This is gone.");
  // A view-once photo can only be opened by the person it was sent to.
  if (msg?.viewOnce && msg.authorId === auth.user.id) return problem.forbidden("View-once: only they can open it.");
  return Response.json({ url: await presignView(media.storageKey) }, { headers: { "Cache-Control": "no-store" } });
}
