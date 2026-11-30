import { randomUUID } from "node:crypto";
import { db } from "@/server/db";
import { deleteObject, headObject, presignUpload, readFirstBytes } from "@/server/media/r2";
import { sniffKind, type MediaKind } from "@/server/media/sniff";

export const MEDIA_RULES: Record<Exclude<MediaKind, "document">, { mimes: string[]; maxBytes: number }> = {
  image: {
    mimes: ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/gif"],
    maxBytes: 30 * 1024 * 1024,
  },
  video: { mimes: ["video/mp4", "video/quicktime", "video/webm"], maxBytes: 250 * 1024 * 1024 },
  audio: {
    mimes: ["audio/mpeg", "audio/mp4", "audio/aac", "audio/wav", "audio/webm", "audio/ogg"],
    maxBytes: 30 * 1024 * 1024,
  },
};

/** `audio/webm;codecs=opus` → `audio/webm`. The stored and signed type is the base. */
export function baseMime(mime: string): string {
  return mime.split(";")[0]!.trim().toLowerCase();
}

export function kindForMime(mime: string): keyof typeof MEDIA_RULES | null {
  const base = baseMime(mime);
  for (const [kind, rule] of Object.entries(MEDIA_RULES)) {
    if (rule.mimes.includes(base)) return kind as keyof typeof MEDIA_RULES;
  }
  return null;
}

export async function createTicket(ownerId: string, mime: string, sizeBytes: number) {
  const kind = kindForMime(mime);
  if (!kind) return { error: "That file type isn't supported." } as const;
  if (sizeBytes > MEDIA_RULES[kind].maxBytes) {
    const mb = Math.round(MEDIA_RULES[kind].maxBytes / 1024 / 1024);
    return { error: `That file is too big (max ${mb} MB).` } as const;
  }
  const type = baseMime(mime);
  const media = await db.media.create({
    data: { ownerId, storageKey: `m/${randomUUID()}`, mime: type, sizeBytes },
  });
  const url = await presignUpload(media.storageKey, type);
  return { media, upload: { url, headers: { "Content-Type": type } } } as const;
}

/**
 * Confirms an upload landed and that its first bytes really are the declared
 * kind, so nothing can be stored as a "photo" that isn't one.
 */
export async function completeUpload(ownerId: string, mediaId: string, meta: { width?: number; height?: number }) {
  const media = await db.media.findFirst({ where: { id: mediaId, ownerId, deletedAt: null } });
  if (!media) return { error: "Upload not found." } as const;
  if (media.status === "READY") return { media } as const;

  const head = await headObject(media.storageKey);
  if (!head || head.sizeBytes === 0) return { error: "The file never arrived. Try again." } as const;

  const declared = kindForMime(media.mime);
  const bytes = await readFirstBytes(media.storageKey);
  const sniffed = bytes ? sniffKind(bytes) : null;
  // audio/mp4 and audio/webm share their container's video signature.
  const containerAudio = declared === "audio" && sniffed === "video";
  if (!declared || !sniffed || (sniffed !== declared && !containerAudio)) {
    await db.media.update({ where: { id: media.id }, data: { status: "FAILED" } });
    await deleteObject(media.storageKey).catch(() => {});
    return { error: "That file doesn't look like what it says it is." } as const;
  }

  const ready = await db.media.update({
    where: { id: media.id },
    data: { status: "READY", sizeBytes: head.sizeBytes, width: meta.width, height: meta.height },
  });
  return { media: ready } as const;
}

/** Only READY media owned by this user can be attached to anything. */
export async function ownReadyMedia(ownerId: string, ids: string[]) {
  if (ids.length === 0) return [];
  const rows = await db.media.findMany({
    where: { id: { in: ids }, ownerId, status: "READY", deletedAt: null },
    select: { id: true },
  });
  const ok = new Set(rows.map((r) => r.id));
  return ids.filter((id) => ok.has(id));
}
