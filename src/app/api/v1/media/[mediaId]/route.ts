import { getSessionUser } from "@/server/auth/session";
import { db } from "@/server/db";
import { presignView } from "@/server/media/r2";

/**
 * A permanent, same-origin address for a photo or video. It checks you are one
 * of the two of you, then redirects to a short-lived signed storage URL. The
 * browser caches the redirect for a while so a gallery doesn't re-ask per scroll.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ mediaId: string }> }) {
  const auth = await getSessionUser();
  if (!auth) return new Response("Unauthorized", { status: 401 });
  const { mediaId } = await ctx.params;
  const media = await db.media.findFirst({
    where: { id: mediaId, status: "READY", deletedAt: null },
    select: { storageKey: true },
  });
  if (!media) return new Response("Not found", { status: 404 });
  const url = await presignView(media.storageKey);
  return new Response(null, {
    status: 302,
    headers: { Location: url, "Cache-Control": "private, max-age=3000" },
  });
}
