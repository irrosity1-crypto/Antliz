import { z } from "zod";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";
import { sendPush } from "@/server/push";

export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const parsed = z
    .object({ mood: z.string().min(1).max(16), note: z.string().trim().max(140).optional() })
    .safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  await db.user.update({
    where: { id: auth.user.id },
    data: { mood: parsed.data.mood, moodNote: parsed.data.note || null, moodAt: new Date() },
  });
  const partner = await partnerOf(auth.user.id);
  void sendPush(partner?.id, {
    title: `${auth.user.displayName} is feeling ${parsed.data.mood}`,
    body: parsed.data.note || "Tap to see how they're doing.",
    url: "/home",
    tag: "mood",
  });
  return new Response(null, { status: 204 });
}
