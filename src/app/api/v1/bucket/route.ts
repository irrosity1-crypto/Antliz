import { z } from "zod";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { sendPush } from "@/server/push";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";

export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const parsed = z
    .object({ text: z.string().trim().min(1).max(200), emoji: z.string().max(16).optional() })
    .safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const item = await db.bucketItem.create({
    data: { text: parsed.data.text, emoji: parsed.data.emoji || "✨", createdById: auth.user.id },
  });
  const partner = await partnerOf(auth.user.id);
  void sendPush(partner?.id, { title: `${auth.user.displayName} added to our bucket list ${item.emoji}`, body: item.text, url: "/bucket", tag: "bucket" });
  return Response.json({ id: item.id }, { status: 201 });
}
