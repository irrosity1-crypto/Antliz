import { z } from "zod";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";
import { sendPush } from "@/server/push";

const Body = z.object({
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().max(5000).optional(),
  happenedOn: z.string().date(),
  place: z.string().trim().max(120).optional(),
  mood: z.string().max(16).optional(),
  mediaIds: z.array(z.string().max(40)).max(30).default([]),
  alsoToGallery: z.boolean().default(true),
});

export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const parsed = Body.safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const { mediaIds, alsoToGallery, happenedOn, ...rest } = parsed.data;
  const media = await db.media.findMany({
    where: { id: { in: mediaIds }, status: "READY", deletedAt: null },
    select: { id: true, mime: true },
  });
  const ids = mediaIds.filter((id) => media.some((m) => m.id === id));
  const memory = await db.memory.create({
    data: {
      ...rest,
      body: rest.body || null,
      place: rest.place || null,
      authorId: auth.user.id,
      happenedOn: new Date(`${happenedOn}T12:00:00Z`),
      media: { create: ids.map((mediaId, position) => ({ mediaId, position })) },
    },
  });
  if (alsoToGallery && ids.length) {
    await db.galleryItem.createMany({
      data: ids.map((mediaId) => ({ mediaId, addedById: auth.user.id, album: "Memories" })),
      skipDuplicates: true,
    });
  }
  const partner = await partnerOf(auth.user.id);
  void sendPush(partner?.id, { title: `${auth.user.displayName} added a memory 📖`, body: memory.title, url: "/memories", tag: "memory", mediaId: media.find((m) => m.mime.startsWith("image/") && ids.includes(m.id))?.id });
  return Response.json({ id: memory.id }, { status: 201 });
}
