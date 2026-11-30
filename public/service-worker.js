/* Antliz service worker (ported from Nova).
 *
 *   1. receive a push and show it, even with the app closed
 *   2. open the right screen when the notification is tapped
 *   3. keep the app openable from the home screen when offline
 *
 * It never caches anything from /api/ and never caches signed storage URLs,
 * so nothing private (and nothing from the vault) is ever written to disk here.
 */

const VERSION = "az-v5";
const SHELL = "shell-" + VERSION;
const STATIC = "static-" + VERSION;
const SHELL_URLS = ["/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    await Promise.all(SHELL_URLS.map((u) => cache.add(u).catch(() => undefined)));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => !k.endsWith(VERSION)).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

const OFFLINE_HTML =
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>Antliz</title><body style="font-family:system-ui;background:#fff7fa;color:#1e1a1d;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center">' +
  '<div><div style="font-size:48px">💗</div><h1>You’re offline</h1><p>Antliz will be right here when your connection comes back.</p>' +
  '<button onclick="location.reload()" style="background:#ae311c;color:#fff;border:0;border-radius:999px;padding:12px 24px;font-size:16px">Try again</button></div>';

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() => new Response(OFFLINE_HTML, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } })),
    );
    return;
  }

  // Hashed build assets and icons never change at the same URL: cache-first.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith((async () => {
      const cache = await caches.open(STATIC);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    })());
  }
});

self.addEventListener("push", (event) => {
  let p = {};
  try { p = event.data ? event.data.json() : {}; } catch (e) { p = { title: "Antliz", body: event.data ? event.data.text() : "" }; }
  const { title = "Antliz", body = "", url = "/home", tag = "general", icon = "/icons/icon-192.png", badge = "/icons/badge-72.png" } = p;

  event.waitUntil((async () => {
    // "close": the call was answered or declined elsewhere, so take the alert away.
    if (p.kind === "close") {
      const open = await self.registration.getNotifications({ tag });
      open.forEach((n) => n.close());
      return;
    }

    const isCall = p.kind === "call";
    if (!isCall) {
      // Already looking at that exact screen? Don't buzz about what's in front of you.
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const target = new URL(url, self.location.origin).pathname;
      const looking = wins.some((c) => {
        try { return c.focused && new URL(c.url).pathname === target; } catch (e) { return false; }
      });
      if (looking) return;
    }

    // Where it came from (Chat, Games, Gallery...) leads the text; a photo, when
    // there is one, is shown inside the notification on phones that support it.
    const text = p.source && !isCall ? p.source + " · " + body : body;
    await self.registration.showNotification(title, {
      body: text, tag, icon, badge,
      image: p.image || undefined,
      renotify: p.renotify !== false,
      requireInteraction: Boolean(p.requireInteraction),
      vibrate: p.vibrate || [80, 40, 80],
      timestamp: Date.now(),
      data: { url, callId: p.callId || null },
      actions: isCall
        ? [{ action: "answer", title: "Answer" }, { action: "decline", title: "Decline" }]
        : [],
    });

    // The same unread count as the in-app bell, on the home-screen icon.
    if (typeof p.unread === "number" && "setAppBadge" in navigator) {
      try { await navigator.setAppBadge(p.unread); } catch (e) { /* unsupported */ }
    }
  })());
});

self.addEventListener("notificationclick", (event) => {
  const data = event.notification.data || {};
  const target = data.url || "/home";
  event.notification.close();

  // Decline straight from the notification, without opening the app.
  if (event.action === "decline" && data.callId) {
    event.waitUntil(fetch("/api/v1/calls/" + data.callId + "/end", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "declined" }),
    }).catch(() => {}));
    return;
  }

  // Answer, or a tap on the notification: open the app, where the call screen
  // is already waiting with its Answer button.
  event.waitUntil((async () => {
    // Tagged so a fresh launch from a notification opens right here instead of home.
    const u = new URL(target, self.location.origin);
    u.searchParams.set("src", "notification");
    const url = u.href;
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of wins) {
      if ("focus" in c) {
        await c.focus();
        if ("navigate" in c && !data.callId) { try { await c.navigate(url); } catch (e) {} }
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(url);
  })());
});
