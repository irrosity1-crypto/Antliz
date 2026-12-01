"use client";

import { useEffect } from "react";

/**
 * Registers the service worker: what makes Antliz installable, and what receives
 * a notification while the app is closed.
 *
 * Registration is deferred to `load` so it never competes with the first paint,
 * and failure is deliberately silent: a browser without service workers should
 * get a perfectly ordinary website, not an error.
 *
 * It registers in development too, because push cannot be tested without it.
 * That is safe here: the worker's navigation fallback only fires when a fetch
 * genuinely throws, so with a dev server running it never serves stale HTML.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    const register = () => {
      void navigator.serviceWorker
        .register("/service-worker.js", { scope: "/" })
        .catch(() => undefined);
    };

    // A tapped notification says where to go. iPhones sometimes just bring
    // the app forward on its old screen, so follow it from here too.
    const go = (url: string) => {
      const next = new URL(url, location.origin);
      if (next.pathname + next.search !== location.pathname + location.search) location.assign(next.href);
    };
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === "open" && typeof e.data.url === "string") go(e.data.url);
    };
    const checkPending = async () => {
      if (document.visibilityState !== "visible" || !("caches" in window)) return;
      try {
        const hit = await caches.match("/__pending-open");
        if (!hit) return;
        const { url, at } = (await hit.json()) as { url: string; at: number };
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k.startsWith("pending-")).map((k) => caches.delete(k)));
        if (Date.now() - at < 60_000) go(url);
      } catch {
        // Nothing waiting.
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    document.addEventListener("visibilitychange", checkPending);
    void checkPending();
    const cleanup = () => {
      navigator.serviceWorker.removeEventListener("message", onMessage);
      document.removeEventListener("visibilitychange", checkPending);
    };

    if (document.readyState === "complete") { register(); return cleanup; }
    window.addEventListener("load", register);
    return () => { cleanup(); window.removeEventListener("load", register); };
  }, []);

  return null;
}
