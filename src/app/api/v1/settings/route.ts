import { z } from "zod";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { sendPush } from "@/server/push";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";

const Body = z.object({
  displayName: z.string().trim().min(1).max(40).optional(),
  togetherSince: z.string().date().nullable().optional(),
  avatarId: z.string().max(40).nullable().optional(),
});

export async function PATCH(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const parsed = Body.safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const { displayName, togetherSince, avatarId } = parsed.data;
  if (avatarId !== undefined) {
    if (avatarId) {
      const media = await db.media.findFirst({ where: { id: avatarId, ownerId: auth.user.id, status: "READY", mime: { startsWith: "image/" } } });
      if (!media) return problem.badRequest("That picture isn't ready yet.");
    }
    await db.user.update({ where: { id: auth.user.id }, data: { avatarId } });
    if (avatarId) {
      const partner = await partnerOf(auth.user.id);
      void sendPush(partner?.id, { title: `${auth.user.displayName} has a new profile picture 📸`, body: "Tap to see it.", url: "/home", tag: "avatar", mediaId: avatarId });
    }
  }
  if (displayName) await db.user.update({ where: { id: auth.user.id }, data: { displayName } });
  if (togetherSince !== undefined) {
    const value = togetherSince ? new Date(togetherSince) : null;
    await db.couple.upsert({ where: { id: 1 }, create: { id: 1, togetherSince: value }, update: { togetherSince: value } });
  }
  return Response.json({ ok: true });
}
