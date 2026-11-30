import type { Prisma, User } from "@prisma/client";
import { db } from "@/server/db";
import { mediaRef } from "@/lib/media-url";
import type { ChatMessage, PartnerState } from "@/lib/types";
import { mediaLabel, sourceOfKey } from "@/lib/chat-source";

const include = {
  media: { include: { media: true }, orderBy: { position: "asc" } },
  reactions: true,
  replyTo: {
    select: {
      id: true,
      authorId: true,
      body: true,
      deletedAt: true,
      media: { select: { mediaId: true, media: { select: { mime: true, deletedAt: true } } }, orderBy: { position: "asc" } },
    },
  },
} satisfies Prisma.MessageInclude;

type Row = Prisma.MessageGetPayload<{ include: typeof include }>;

function excerpt(row: NonNullable<Row["replyTo"]>): string {
  if (row.deletedAt) return "Unsent message";
  if (row.body) return row.body.slice(0, 140);
  return row.media.length ? mediaLabel(row.media.map((m) => m.media.mime)) : "";
}

export function toDto(row: Row): ChatMessage {
  const deleted = row.deletedAt !== null;
  return {
    id: row.id,
    seq: row.seq,
    authorId: row.authorId,
    body: deleted ? null : row.body,
    replyTo: row.replyTo && !deleted
      ? {
          id: row.replyTo.id,
          authorId: row.replyTo.authorId,
          excerpt: excerpt(row.replyTo),
          mediaId: row.replyTo.deletedAt ? null : row.replyTo.media.find((m) => !m.media.deletedAt && m.media.mime.startsWith("image/"))?.mediaId ?? null,
        }
      : null,
    media: deleted ? [] : row.media.filter((m) => !m.media.deletedAt).map((m) => mediaRef(m.media)),
    reactions: deleted ? [] : row.reactions.map((r) => ({ userId: r.userId, emoji: r.emoji })),
    createdAt: row.createdAt.toISOString(),
    editedAt: row.editedAt?.toISOString() ?? null,
    deleted,
    via: sourceOfKey(row.clientKey),
  };
}

export async function partnerState(me: User, vault = false): Promise<PartnerState> {
  const partner = await db.user.findFirst({ where: { id: { not: me.id } } });
  if (!partner) return { typing: false, deliveredSeq: 0, readSeq: 0, lastActiveAt: null };
  const typingUntil = vault ? partner.vaultTypingUntil : partner.typingUntil;
  return {
    typing: typingUntil !== null && typingUntil > new Date(),
    deliveredSeq: vault ? partner.vaultReadSeq : partner.chatDeliveredSeq,
    readSeq: vault ? partner.vaultReadSeq : partner.chatReadSeq,
    lastActiveAt: partner.lastActiveAt.toISOString(),
  };
}

/** The newest page, or the page before a seq when scrolling back. */
export async function latest(limit: number, beforeSeq?: number) {
  const rows = await db.message.findMany({
    where: beforeSeq ? { seq: { lt: beforeSeq } } : {},
    include,
    orderBy: { seq: "desc" },
    take: limit + 1,
  });
  const hasMore = rows.length > limit;
  return { messages: rows.slice(0, limit).reverse().map(toDto), hasMore };
}

/** Everything created or changed since a cursor: new messages, edits, reactions, unsends. */
export async function changedSince(since: Date) {
  const rows = await db.message.findMany({
    where: { updatedAt: { gt: since } },
    include,
    orderBy: { seq: "asc" },
    take: 500,
  });
  return rows.map(toDto);
}

export async function findMessage(id: string) {
  return db.message.findUnique({ where: { id }, include });
}

export async function createMessage(input: {
  authorId: string;
  body: string | null;
  replyToId?: string;
  mediaIds: string[];
  clientKey: string;
}) {
  // Retrying with the same key returns the original rather than posting twice.
  const existing = await db.message.findUnique({ where: { clientKey: input.clientKey }, include });
  if (existing) return { row: existing, created: false };
  const row = await db.message.create({
    data: {
      authorId: input.authorId,
      body: input.body,
      clientKey: input.clientKey,
      replyToId: input.replyToId,
      media: { create: input.mediaIds.map((mediaId, position) => ({ mediaId, position })) },
    },
    include,
  });
  return { row, created: true };
}

/** A safe "now" for the poll cursor: a little in the past, so a write that
 *  committed during this request is never skipped. Duplicates merge by id. */
export function cursorNow(): string {
  return new Date(Date.now() - 3000).toISOString();
}
