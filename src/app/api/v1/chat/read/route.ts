import { z } from "zod";
import { apiUser } from "@/server/auth/guard";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";

export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const parsed = z
    .object({ seq: z.number().int().nonnegative(), vault: z.boolean().optional() })
    .safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const me = auth.user;
  const { seq, vault } = parsed.data;
  if (vault) {
    if (seq > me.vaultReadSeq) await db.user.update({ where: { id: me.id }, data: { vaultReadSeq: seq } });
  } else if (seq > me.chatReadSeq) {
    await db.user.update({
      where: { id: me.id },
      data: { chatReadSeq: seq, chatDeliveredSeq: Math.max(me.chatDeliveredSeq, seq) },
    });
  }
  // Having seen the chat, its entries in the bell are read too.
  await db.notification.updateMany({
    where: { userId: me.id, readAt: null, tag: { in: vault ? ["vault"] : ["chat", "reaction"] } },
    data: { readAt: new Date() },
  });
  return new Response(null, { status: 204 });
}
