import { z } from "zod";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { sendPush } from "@/server/push";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";

/** Add uploads, or photos from chat, to the shared gallery. */
export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const parsed = z
    .object({ mediaIds: z.array(z.string().max(40)).min(1).max(100), album: z.string().trim().max(40).optional() })
    .safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const media = await db.media.findMany({
    where: { id: { in: parsed.data.mediaIds }, status: "READY", deletedAt: null, gallery: null },
    select: { id: true, mime: true },
  });
  const usable = media.filter((m) => m.mime.startsWith("image/") || m.mime.startsWith("video/"));
  await db.galleryItem.createMany({
    data: usable.map((m) => ({ mediaId: m.id, addedById: auth.user.id, album: parsed.data.album || null })),
    skipDuplicates: true,
  });
  if (usable.length) {
    const videos = usable.filter((m) => m.mime.startsWith("video/")).length;
    const photos = usable.length - videos;
    const what = [photos && `${photos} photo${photos > 1 ? "s" : ""}`, videos && `${videos} video${videos > 1 ? "s" : ""}`].filter(Boolean).join(" and ");
    const partner = await partnerOf(auth.user.id);
    void sendPush(partner?.id, { title: `${auth.user.displayName} added ${what} 📸`, body: parsed.data.album ? `To "${parsed.data.album}"` : "Tap to see them in the gallery.", url: "/gallery", tag: "gallery", mediaId: usable.find((m) => m.mime.startsWith("image/"))?.id });
  }
  return Response.json({ added: usable.length }, { status: 201 });
}
