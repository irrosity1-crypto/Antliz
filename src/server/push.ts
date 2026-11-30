import webpush, { type PushSubscription as WebPushSubscription } from "web-push";
import { db } from "@/server/db";
import { presignView } from "@/server/media/r2";

/** Where a notification came from, from the screen it opens. */
export function sourceOf(url: string, tag = ""): string {
  if (tag.startsWith("call")) return "📞 Calls";
  if (url.startsWith("/home")) return "🏠 Us";
  if (url.startsWith("/chat")) return "💬 Chat";
  if (url.startsWith("/vault")) return "🔒 Vault";
  if (url.startsWith("/games")) return "🎮 Games";
  if (url.startsWith("/gallery")) return "🖼️ Gallery";
  if (url.startsWith("/memories")) return "📖 Memories";
  if (url.startsWith("/plans")) return "📅 Plans";
  if (url.startsWith("/bucket")) return "✨ Bucket list";
  if (url.startsWith("/letters")) return "💌 Letters";
  return "💗 Antliz";
}

/**
 * Web Push, ported from Nova. The payload is encrypted to keys only the phone
 * holds, so Google and Apple relay bytes they cannot read. Missing VAPID keys
 * never throw: the app simply runs without notifications.
 */

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY ?? "";
const SUBJECT = process.env.VAPID_SUBJECT ?? "mailto:nobody@example.com";

let configured = false;
function configure(): boolean {
  if (configured) return true;
  if (!PUBLIC_KEY || !PRIVATE_KEY) return false;
  webpush.setVapidDetails(SUBJECT, PUBLIC_KEY, PRIVATE_KEY);
  configured = true;
  return true;
}

export type PushMessage = {
  title: string;
  body: string;
  url: string;
  tag: string;
  urgent?: boolean;
  /** Seconds the push service may hold it for an offline phone (default a day). */
  ttl?: number;
  /** Extra fields the service worker understands: call buttons, close, vibration. */
  extra?: Record<string, unknown>;
  /** A photo to show in the notification and next to it in the bell. */
  mediaId?: string;
};

function toSubscription(row: { endpoint: string; keys: unknown }): WebPushSubscription | null {
  const keys = row.keys as { p256dh?: string; auth?: string } | null;
  if (!keys?.p256dh || !keys.auth) return null;
  return { endpoint: row.endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
}

/** Ringing alerts repeat and "close" only clears one; neither belongs in the inbox. */
function belongsInInbox(message: PushMessage): boolean {
  const kind = message.extra?.kind;
  return kind !== "call" && kind !== "close" && message.tag !== "welcome" && Boolean(message.title);
}

/**
 * Never throws: a notification that fails must not undo what caused it.
 * Every notification is also saved to the in-app inbox (the bell), even when
 * push itself is off, so nothing is ever lost.
 */
export async function sendPush(userId: string | null | undefined, message: PushMessage): Promise<void> {
  if (!userId) return;
  let unread: number | undefined;
  if (belongsInInbox(message)) {
    try {
      await db.notification.create({
        data: { userId, title: message.title.slice(0, 200), body: message.body.slice(0, 500), url: message.url, tag: message.tag, mediaId: message.mediaId },
      });
      unread = await db.notification.count({ where: { userId, readAt: null } });
    } catch {
      // The inbox is a convenience; the push still goes out.
    }
  }
  if (!configure()) return;
  try {
    const rows = await db.pushSubscription.findMany({ where: { userId } });
    const dead: string[] = [];
    const { extra, ttl, mediaId, ...rest } = message;
    // Android shows the picture inside the notification. The link is signed and
    // short-lived, so it only works for the next hour and only for that photo.
    let image: string | undefined;
    if (mediaId) {
      const media = await db.media.findUnique({ where: { id: mediaId }, select: { storageKey: true, mime: true } });
      if (media?.mime.startsWith("image/")) image = await presignView(media.storageKey).catch(() => undefined);
    }
    const payload = JSON.stringify({
      ...rest,
      ...extra,
      unread,
      image,
      source: sourceOf(message.url, message.tag),
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-72.png",
    });
    await Promise.all(
      rows.map(async (row) => {
        const sub = toSubscription(row);
        if (!sub) return void dead.push(row.id);
        try {
          await webpush.sendNotification(sub, payload, {
            TTL: ttl ?? 24 * 60 * 60,
            urgency: message.urgent ? "high" : "normal",
            topic: message.tag.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || "general",
          });
        } catch (err) {
          const status = (err as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) dead.push(row.id);
        }
      }),
    );
    if (dead.length) await db.pushSubscription.deleteMany({ where: { id: { in: dead } } });
  } catch {
    // Best effort only.
  }
}
