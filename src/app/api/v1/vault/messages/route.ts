import { z } from "zod";
import { partnerOf } from "@/server/auth/guard";
import { cursorNow, partnerState } from "@/server/chat/service";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { guard } from "@/server/http/rate-limit";
import { jsonBody } from "@/server/http/request";
import { sendPush } from "@/server/push";
import { toVaultDto, vaultInclude, vaultUser } from "@/server/vault";

export async function GET(req: Request) {
  const auth = await vaultUser();
  if ("response" in auth) return auth.response;
  const since = new URL(req.url).searchParams.get("since");
  const cursor = cursorNow();
  const rows = since && !Number.isNaN(Date.parse(since))
    ? await db.vaultMessage.findMany({ where: { updatedAt: { gt: new Date(since) } }, include: vaultInclude, orderBy: { seq: "asc" }, take: 500 })
    : (await db.vaultMessage.findMany({ include: vaultInclude, orderBy: { seq: "desc" }, take: 200 })).reverse();
  return Response.json({ messages: rows.map((r) => toVaultDto(r, auth.user.id)), cursor, partner: await partnerState(auth.user, true) });
}

const b64 = z.string().regex(/^[A-Za-z0-9+/=_-]+$/);
const Body = z.object({
  cipher: b64.max(40_000).optional(),
  iv: b64.max(40).optional(),
  mediaIds: z.array(z.string().max(40)).max(10).default([]),
  viewOnce: z.boolean().default(false),
  replyToId: z.string().max(40).optional(),
  clientKey: z.string().min(8).max(80),
});

export async function POST(req: Request) {
  const auth = await vaultUser();
  if ("response" in auth) return auth.response;
  const me = auth.user;
  const limited = guard("vault-send", me.id, { limit: 60, windowSeconds: 60 });
  if (limited) return limited;
  const parsed = Body.safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const { cipher, iv, mediaIds, viewOnce, replyToId, clientKey } = parsed.data;
  if (!cipher && mediaIds.length === 0) return problem.badRequest("Nothing to send.");
  if (Boolean(cipher) !== Boolean(iv)) return problem.badRequest("Malformed message.");

  const existing = await db.vaultMessage.findUnique({ where: { clientKey }, include: vaultInclude });
  if (existing) return Response.json({ message: toVaultDto(existing, me.id) });

  const media = await db.vaultMedia.findMany({
    where: { id: { in: mediaIds }, ownerId: me.id, status: "READY", messageId: null, deletedAt: null },
    select: { id: true },
  });
  const replyTo = replyToId ? await db.vaultMessage.findUnique({ where: { id: replyToId }, select: { id: true } }) : null;
  const row = await db.vaultMessage.create({
    data: {
      authorId: me.id,
      cipher,
      iv,
      viewOnce: viewOnce && media.length > 0,
      replyToId: replyTo?.id,
      clientKey,
      media: { connect: media.map((m) => ({ id: m.id })) },
    },
    include: vaultInclude,
  });
  await db.user.update({ where: { id: me.id }, data: { vaultTypingUntil: null, vaultReadSeq: row.seq } });

  // Deliberately says nothing about what was sent.
  const partner = await partnerOf(me.id);
  void sendPush(partner?.id, {
    title: `🔒 ${me.displayName}`,
    body: row.viewOnce ? "Sent you a view-once 🔥 Open it in the vault" : media.length ? "Sent you something private 💌" : "Sent you a private message 💌",
    url: "/vault",
    tag: "vault",
    urgent: true,
  });
  return Response.json({ message: toVaultDto(row, me.id) }, { status: 201 });
}
