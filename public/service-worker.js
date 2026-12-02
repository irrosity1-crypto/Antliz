/* Antliz service worker (ported from Nova).
 *
 *   1. receive a push and show it, even with the app closed
 *   2. open the right screen when the notification is tapped
 *   3. keep the app openable from the home screen when offline, and every tab
 *      switchable without data: the last copy of each tab's page is kept and
 *      shown when the network is gone, the way WhatsApp still opens offline
 *   4. reply to, heart, or play a chat message straight from the notification
 *      (chat only: vault notifications never carry anything to act on)
 *
 * It never caches anything from /api/ and never caches signed storage URLs.
 * Pages are kept, but the vault's page is only its locked gate (everything in
 * it is decrypted in memory from /api/), so nothing from the vault is stored.
 */

const VERSION = "az-v10";
const SHELL = "shell-" + VERSION;
const STATIC = "static-" + VERSION;
const PAGES = "pages-" + VERSION;
const PENDING_OPEN = "/__pending-open";
// iPhones and Safari on Mac show no buttons on web notifications.
const APPLE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && !/Chrome|Firefox|Edg/.test(navigator.userAgent));

/** Diagnostics for notification taps; see /api/v1/client-log. */
function report(what) {
  return fetch("/api/v1/client-log", {
    method: "POST",
    credentials: "include",
    body: JSON.stringify(Object.assign({ sw: VERSION, ua: navigator.userAgent.slice(0, 160) }, what)),
  }).catch(() => {});
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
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

// Every place in the bottom bar and the "More" sheet.
const TAB_PATHS = ["/home", "/chat", "/gallery", "/plans", "/games", "/memories", "/letters", "/bucket", "/vault", "/settings"];
const keepable = (pathname) => TAB_PATHS.some((t) => pathname === t || pathname.startsWith(t + "/"));
const pageKey = (pathname) => new Request(self.location.origin + pathname);

/** Store a freshly loaded page, plus the scripts and styles it needs to run. */
async function keepPage(pathname, res) {
  if (!res.ok || res.redirected || !(res.headers.get("Content-Type") || "").includes("text/html")) return;
  const html = await res.clone().text();
  await (await caches.open(PAGES)).put(pageKey(pathname), res);
  const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || [])];
  const stat = await caches.open(STATIC);
  await Promise.all(assets.map(async (a) => {
    if (await stat.match(a)) return;
    const r = await fetch(a).catch(() => null);
    if (r && r.ok) await stat.put(a, r);
  }));
}

const warmedAt = new Map();
/** Quietly refresh the kept copy of a tab, at most once per `everyMs`. */
async function warm(pathname, everyMs) {
  if (!keepable(pathname) || Date.now() - (warmedAt.get(pathname) || 0) < everyMs) return;
  warmedAt.set(pathname, Date.now());
  const res = await fetch(pathname, { credentials: "include", headers: { Accept: "text/html" } }).catch(() => null);
  if (res) await keepPage(pathname, res).catch(() => {});
}

async function offlinePage(pathname) {
  // Opening the app itself ("/") lands on the home screen, as it does online.
  const path = pathname === "/" ? "/home" : pathname;
  const hit = keepable(path) && (await caches.match(pageKey(path), { cacheName: PAGES }));
  return hit || new Response(OFFLINE_HTML, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

self.addEventListener("message", (event) => {
  const d = event.data || {};
  if (d.type === "warm" && typeof d.path === "string") {
    // The screen you're on now, then (rarely) every other tab, one at a time.
    event.waitUntil((async () => {
      await warm(d.path, 60_000);
      if (d.all) for (const t of TAB_PATHS) await warm(t, 30 * 60_000);
    })());
  } else if (d.type === "forget-pages") {
    warmedAt.clear();
    event.waitUntil(caches.delete(PAGES));
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (keepable(url.pathname)) event.waitUntil(keepPage(url.pathname, res.clone()).catch(() => {}));
        return res;
      } catch (e) {
        return offlinePage(url.pathname);
      }
    })());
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
    const isChat = p.kind === "chat" && typeof p.messageId === "string";
    if (!isCall) {
      // Already looking at that exact screen? Don't buzz about what's in front of you.
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const target = new URL(url, self.location.origin).pathname;
      const looking = wins.some((c) => {
        // iOS can report a backgrounded app as focused; it must also be visible,
        // or the alert is swallowed (and iOS drops apps that push silently).
        try { return c.focused && c.visibilityState === "visible" && new URL(c.url).pathname === target; } catch (e) { return false; }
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
      data: { url, callId: p.callId || null, messageId: isChat ? p.messageId : null, voice: Boolean(p.voice) },
      actions: isCall
        ? [{ action: "answer", title: "Answer" }, { action: "decline", title: "Decline" }]
        : isChat
          ? [
              // Android types the reply right in the notification; elsewhere
              // the button opens the small reply screen instead.
              { action: "reply", type: "text", title: "Reply", placeholder: "Message…" },
              p.voice ? { action: "play", title: "▶ Play" } : { action: "heart", title: "❤️" },
            ]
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
  // iPhones show no buttons on web notifications, so a plain tap on a chat
  // message opens the small reply screen (with the voice note player) instead.
  const noButtons = APPLE || typeof Notification === "undefined" || !(Notification.maxActions > 0);
  const target = data.messageId && !event.action && noButtons
    ? "/quick/" + data.messageId + (data.voice ? "?play=1" : "?reply=1")
    : data.url || "/home";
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

  const quick = (path) => {
    const u = new URL(path, self.location.origin);
    u.searchParams.set("src", "notification");
    return self.clients.openWindow ? self.clients.openWindow(u.href) : undefined;
  };

  if (data.messageId && event.action === "reply") {
    const text = (event.reply || "").trim();
    // No inline typing on this phone: open the little reply screen.
    if (!text) { event.waitUntil(quick("/quick/" + data.messageId + "?reply=1")); return; }
    event.waitUntil(fetch("/api/v1/chat/messages", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: text, replyToId: data.messageId, clientKey: "sw-" + Date.now() + "-" + Math.random().toString(36).slice(2, 10) }),
    }).then((res) => {
      if (!res.ok) throw new Error(String(res.status));
      return self.registration.showNotification("Sent 💗", { body: text, tag: "chat-sent", silent: true, icon: "/icons/icon-192.png", badge: "/icons/badge-72.png" })
        .then(() => setTimeout(() => self.registration.getNotifications({ tag: "chat-sent" }).then((ns) => ns.forEach((n) => n.close())), 4000));
    }).catch(() => quick("/quick/" + data.messageId + "?reply=1")));
    return;
  }

  if (data.messageId && event.action === "heart") {
    event.waitUntil(fetch("/api/v1/chat/messages/" + data.messageId + "/reactions", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emoji: "❤️" }),
    }).catch(() => {}));
    return;
  }

  // A service worker can't make sound, so Play opens the small player screen.
  if (data.messageId && event.action === "play") {
    event.waitUntil(quick("/quick/" + data.messageId + "?play=1"));
    return;
  }

  // Answer, or a tap on the notification: open the app, where the call screen
  // is already waiting with its Answer button.
  event.waitUntil((async () => {
    // Tagged so a fresh launch from a notification opens right here instead of home.
    const u = new URL(target, self.location.origin);
    u.searchParams.set("src", "notification");
    const url = u.href;
    // iPhones don't always let us steer the app from here, so the page is
    // also told directly, and a short-lived note is left for it to find when
    // it opens (see ServiceWorker.tsx).
    if (!data.callId) {
      try {
        const cache = await caches.open("pending-" + VERSION);
        await cache.put(PENDING_OPEN, new Response(JSON.stringify({ url, at: Date.now() })));
      } catch (e) { /* best effort */ }
    }
    const log = { tap: event.action || "body", target, noButtons, maxActions: typeof Notification === "undefined" ? "none" : Notification.maxActions, steps: [] };
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    log.windows = wins.map((c) => { try { return new URL(c.url).pathname; } catch (e) { return "?"; } });
    let handled = false;
    for (const c of wins) {
      if ("focus" in c) {
        try { await c.focus(); log.steps.push("focus ok"); } catch (e) { log.steps.push("focus failed"); }
        if (!data.callId) {
          try { c.postMessage({ type: "open", url }); log.steps.push("posted"); } catch (e) { log.steps.push("post failed"); }
          if ("navigate" in c) {
            try { const r = await c.navigate(url); log.steps.push(r ? "navigate ok" : "navigate null"); } catch (e) { log.steps.push("navigate failed: " + e); }
          } else log.steps.push("no navigate");
        }
        handled = true;
        break;
      }
    }
    if (!handled && self.clients.openWindow) {
      try { const w = await self.clients.openWindow(url); log.steps.push(w ? "openWindow ok" : "openWindow null"); } catch (e) { log.steps.push("openWindow failed: " + e); }
    }
    if (!data.callId) {
      // iOS may relaunch the app on its start page a moment later; keep
      // telling whatever window appears where to go.
      for (const ms of [700, 1500, 3000]) {
        await wait(ms);
        const now = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        now.forEach((c) => { try { c.postMessage({ type: "open", url }); } catch (e) {} });
      }
      log.later = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).map((c) => { try { return new URL(c.url).pathname; } catch (e) { return "?"; } });
    }
    await report(log);
  })());
});
