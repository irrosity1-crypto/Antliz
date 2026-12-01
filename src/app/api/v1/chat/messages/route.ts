import { z } from "zod";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { changedSince, createMessage, cursorNow, latest, partnerState, toDto } from "@/server/chat/service";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { guard } from "@/server/http/rate-limit";
import { jsonBody } from "@/server/http/request";
import { ownReadyMedia } from "@/server/media/service";
import { sendPush } from "@/server/push";
import type { ChatMessage } from "@/lib/types";
import { mediaLabel, sourceOfKey } from "@/lib/chat-source";

export async function GET(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const me = auth.user;
  const url = new URL(req.url);
  const since = url.searchParams.get("since");
  const before = Number(url.searchParams.get("before") ?? 0) || undefined;

  const cursor = cursorNow();
  let messages: ChatMessage[];
  let hasMore: boolean | undefined;
  if (since && !Number.isNaN(Date.parse(since))) {
    messages = await changedSince(new Date(since));
  } else {
    ({ messages, hasMore } = await latest(60, before));
  }

  // Fetching counts as "delivered" for whatever the partner sent.
  const top = await db.message.aggregate({ _max: { seq: true } });
  const maxSeq = top._max.seq ?? 0;
  if (maxSeq > me.chatDeliveredSeq || Date.now() - me.lastActiveAt.getTime() > 30_000) {
    await db.user.update({
      where: { id: me.id },
      data: { chatDeliveredSeq: Math.max(me.chatDeliveredSeq, maxSeq), lastActiveAt: new Date() },
    });
  }

  return Response.json({ messages, cursor, partner: await partnerState(me), hasMore });
}

const Body = z.object({
  body: z.string().trim().max(5000).optional(),
  replyToId: z.string().max(40).optional(),
  mediaIds: z.array(z.string().max(40)).max(20).default([]),
  clientKey: z.string().min(8).max(80),
});

export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const me = auth.user;
  const limited = guard("chat-send", me.id, { limit: 90, windowSeconds: 60 });
  if (limited) return limited;

  const parsed = Body.safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const mediaIds = await ownReadyMedia(me.id, parsed.data.mediaIds);
  const body = parsed.data.body || null;
  if (!body && mediaIds.length === 0) return problem.badRequest("Say something first.");

  const { row, created } = await createMessage({
    authorId: me.id,
    body,
    replyToId: parsed.data.replyToId,
    mediaIds,
    clientKey: parsed.data.clientKey,
  });
  await db.user.update({
    where: { id: me.id },
    data: { typingUntil: null, chatReadSeq: Math.max(me.chatReadSeq, row.seq), lastActiveAt: new Date() },
  });

  if (created) {
    const partner = await partnerOf(me.id);
    const label = mediaLabel(row.media.map((m) => m.media.mime));
    const via = sourceOfKey(row.clientKey);
    const photo = row.media.find((m) => m.media.mime.startsWith("image/"))?.media.id;
    void sendPush(partner?.id, {
      title: `💬 ${me.displayName}`,
      body: (via ? `${via} · ` : "") + (body ? (row.media.length && !via ? `${label} · ${body}` : body) : label),
      url: "/chat",
      tag: "chat",
      urgent: true,
      mediaId: photo,
      // Lets the notification offer Reply / Play / ❤️ without opening the app.
      extra: { kind: "chat", messageId: row.id, voice: row.media.some((m) => m.media.mime.startsWith("audio/")) },
    });
  }
  return Response.json({ message: toDto(row) }, { status: created ? 201 : 200 });
}
