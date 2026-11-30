import { z } from "zod";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { sendPush } from "@/server/push";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";

type Ctx = { params: Promise<{ itemId: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const { itemId } = await ctx.params;
  const parsed = z.object({ done: z.boolean() }).safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const item = await db.bucketItem.findUnique({ where: { id: itemId } });
  if (item && parsed.data.done && !item.doneAt) {
    const partner = await partnerOf(auth.user.id);
    void sendPush(partner?.id, { title: `🎉 We did it! ${item.emoji}`, body: `${auth.user.displayName} ticked off "${item.text}"`, url: "/bucket", tag: "bucket" });
  }
  await db.bucketItem.update({
    where: { id: itemId },
    data: parsed.data.done ? { doneAt: new Date(), doneById: auth.user.id } : { doneAt: null, doneById: null },
  }).catch(() => null);
  return new Response(null, { status: 204 });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const { itemId } = await ctx.params;
  await db.bucketItem.delete({ where: { id: itemId } }).catch(() => null);
  return new Response(null, { status: 204 });
}
