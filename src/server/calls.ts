import type { Call } from "@prisma/client";
import { db } from "@/server/db";

/** How long a call may ring before it counts as missed. */
export const RING_MS = 45_000;

type IceServer = { urls: string | string[]; username?: string; credential?: string };

const PUBLIC_STUN: IceServer[] = [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] }];

/**
 * ICE servers for a call. STUN alone connects most Wi-Fi calls; many mobile
 * networks need a TURN relay, which Cloudflare provides with short-lived
 * credentials minted here so the long-lived API token never reaches a phone.
 */
export async function iceServers(): Promise<IceServer[]> {
  const keyId = process.env.CF_TURN_KEY_ID;
  const token = process.env.CF_TURN_API_TOKEN;
  if (!keyId || !token) return PUBLIC_STUN;
  try {
    const res = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${keyId}/credentials/generate-ice-servers`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ttl: 6 * 60 * 60 }),
      cache: "no-store",
    });
    if (!res.ok) return PUBLIC_STUN;
    const body = (await res.json()) as { iceServers?: IceServer | IceServer[] };
    const list = Array.isArray(body.iceServers) ? body.iceServers : body.iceServers ? [body.iceServers] : [];
    return list.length ? list : PUBLIC_STUN;
  } catch {
    return PUBLIC_STUN;
  }
}

function duration(ms: number): string {
  const s = Math.max(1, Math.round(ms / 1000));
  return s >= 3600
    ? `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`
    : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** The WhatsApp-style line left in the chat once a call is over. */
export async function logCall(call: Call): Promise<void> {
  const icon = call.kind === "video" ? "📹" : "📞";
  const what = call.kind === "video" ? "video call" : "voice call";
  const body =
    call.answeredAt && call.endedAt
      ? `${icon} ${what[0]!.toUpperCase()}${what.slice(1)} · ${duration(call.endedAt.getTime() - call.answeredAt.getTime())}`
      : call.status === "declined"
        ? `${icon} Declined ${what}`
        : `${icon} Missed ${what}`;
  await db.message
    .create({ data: { authorId: call.callerId, body, clientKey: `call-${call.id}` } })
    .catch(() => {}); // the unique clientKey makes this idempotent
}

/** Finish a call exactly once. Returns the updated row. */
export async function finishCall(call: Call, status: "ended" | "declined" | "missed"): Promise<Call> {
  if (call.endedAt) return call;
  const ended = await db.call.update({
    where: { id: call.id },
    data: { status: call.answeredAt ? "ended" : status, endedAt: new Date() },
  });
  await logCall(ended);
  const caller = await db.user.findUnique({ where: { id: ended.callerId }, select: { displayName: true } });
  await settleCallNotification(ended, caller?.displayName ?? "").catch(() => {});
  return ended;
}

/** A ringing call nobody answered in time is missed, whoever notices first. */
export async function expireIfStale(call: Call): Promise<Call> {
  if (call.status === "ringing" && Date.now() - call.createdAt.getTime() > RING_MS) {
    return finishCall(call, "missed");
  }
  return call;
}

export function callDto(call: Call, viewerId: string) {
  return {
    id: call.id,
    kind: call.kind as "audio" | "video",
    status: call.status,
    incoming: call.calleeId === viewerId,
    offer: call.calleeId === viewerId ? call.offer : null,
    answer: call.callerId === viewerId ? call.answer : null,
    createdAt: call.createdAt.toISOString(),
    answeredAt: call.answeredAt?.toISOString() ?? null,
  };
}

// ─── Ringing by notification ──────────────────────────────────────────────────
// A web app cannot ring like a native call while the phone is locked. The
// closest honest equivalent: re-send the call notification every few seconds
// while it is still ringing. Each one buzzes and sounds again, stays on screen
// until touched, and carries Answer / Decline buttons.

const RING_EVERY_MS = 4500;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function ringLoop(callId: string, callerName: string): Promise<void> {
  const { sendPush } = await import("@/server/push");
  const started = Date.now();
  while (Date.now() - started < RING_MS) {
    const call = await db.call.findUnique({ where: { id: callId } });
    if (!call || call.status !== "ringing") return;
    await sendPush(call.calleeId, {
      title: `${call.kind === "video" ? "📹" : "📞"} ${callerName} is calling...`,
      body: `Incoming ${call.kind === "video" ? "video" : "voice"} call · tap to answer`,
      url: "/home",
      tag: `call-${callId}`,
      urgent: true,
      ttl: 30,
      extra: { kind: "call", callId, requireInteraction: true, vibrate: [600, 300, 600, 300, 600], renotify: true },
    });
    await sleep(RING_EVERY_MS);
  }
  const call = await db.call.findUnique({ where: { id: callId } });
  if (call?.status === "ringing") await finishCall(call, "missed");
}

/** Take the ringing alert off the callee's screen, or turn it into "Missed call". */
export async function settleCallNotification(call: Call, callerName: string): Promise<void> {
  const { sendPush } = await import("@/server/push");
  const missed = !call.answeredAt && call.status !== "declined";
  await sendPush(call.calleeId, missed
    ? {
        title: `${call.kind === "video" ? "📹" : "📞"} Missed call from ${callerName}`,
        body: "Tap to call back.",
        url: "/chat",
        tag: `call-${call.id}`,
        extra: { renotify: false },
      }
    : { title: "", body: "", url: "/home", tag: `call-${call.id}`, ttl: 60, extra: { kind: "close" } });
}
