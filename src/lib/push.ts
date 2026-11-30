"use client";

import { api } from "@/lib/api";

/**
 * Turning on notifications, from the browser's side.
 *
 * The order matters and is not obvious:
 *   1. the service worker must be registered and *active* before a subscription
 *      can be created — `navigator.serviceWorker.ready` is the wait for that;
 *   2. `Notification.requestPermission()` only counts inside a user gesture, so
 *      this is called from a click and never on mount;
 *   3. on iOS none of this exists at all until the app is on the home screen,
 *      which is why the join flow asks to install first there.
 */

export type PushOutcome =
  | "subscribed"
  | "denied"
  | "unsupported"
  | "needs-install"
  | "failed";

export function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  );
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * VAPID keys travel as base64url; PushManager wants raw bytes.
 *
 * The buffer is allocated explicitly so the result is a `Uint8Array<ArrayBuffer>`
 * rather than the `ArrayBufferLike` default — `applicationServerKey` will not
 * accept one that might be backed by a SharedArrayBuffer.
 */
function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const normalised = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(normalised);
  const output = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i);
  return output;
}

export async function enablePush(): Promise<PushOutcome> {
  if (!pushSupported()) {
    // On an iPhone that has not been installed yet this is the *expected*
    // answer, not a fault, and the UI says so differently.
    return isIOS() && !isStandalone() ? "needs-install" : "unsupported";
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!publicKey) return "unsupported";

  let permission: NotificationPermission;
  try {
    permission = await Notification.requestPermission();
  } catch {
    return "failed";
  }
  if (permission !== "granted") return "denied";

  try {
    const registration = await navigator.serviceWorker.ready;

    // Re-use an existing subscription rather than making a second one for the
    // same device; the endpoint is unique, but a needless re-subscribe churns
    // the row and can drop pushes in flight.
    const existing = await registration.pushManager.getSubscription();
    const subscription =
      existing ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      }));

    const json = subscription.toJSON() as {
      endpoint?: string;
      keys?: { p256dh?: string; auth?: string };
    };
    if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) return "failed";

    await api("/push", {
      method: "POST",
      json: { endpoint: json.endpoint, keys: { p256dh: json.keys.p256dh, auth: json.keys.auth } },
    });
    return "subscribed";
  } catch {
    return "failed";
  }
}

/** Turn this device off without touching their other phones. */
export async function disablePush(): Promise<void> {
  if (!pushSupported()) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return;
    await api("/push", {
      method: "DELETE",
      json: { endpoint: subscription.endpoint },
    });
    await subscription.unsubscribe();
  } catch {
    // Best effort: the server row is the one that matters, and a stale one is
    // reaped on its first failed delivery.
  }
}

export async function pushEnabledHere(): Promise<boolean> {
  if (!pushSupported() || Notification.permission !== "granted") return false;
  try {
    const registration = await navigator.serviceWorker.ready;
    return (await registration.pushManager.getSubscription()) !== null;
  } catch {
    return false;
  }
}
