"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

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
  const pathname = usePathname();
  const warmedAll = useRef(false);

  // Keep a copy of the screen you're on (and, once per app open, every other
  // tab) so the tabs still switch when there's no data.
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !navigator.onLine) return;
    const all = !warmedAll.current;
    warmedAll.current = true;
    const t = window.setTimeout(() => {
      void navigator.serviceWorker.ready.then((reg) => reg.active?.postMessage({ type: "warm", path: pathname, all })).catch(() => {});
    }, all ? 4000 : 800);
    return () => window.clearTimeout(t);
  }, [pathname]);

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
      if (next.pathname + next.search === location.pathname + location.search) return;
      void fetch("/api/v1/client-log", { method: "POST", body: JSON.stringify({ page: "following tap", from: location.pathname, to: next.pathname }), keepalive: true }).catch(() => {});
      location.assign(next.href);
    };
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === "open" && typeof e.data.url === "string") go(e.data.url);
    };
    const takePending = async (): Promise<boolean> => {
      if (!("caches" in window)) return false;
      try {
        const hit = await caches.match("/__pending-open");
        if (!hit) return false;
        const { url, at } = (await hit.json()) as { url: string; at: number };
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k.startsWith("pending-")).map((k) => caches.delete(k)));
        if (Date.now() - at < 60_000) { go(url); return true; }
      } catch {
        // Nothing waiting.
      }
      return false;
    };
    // iOS can open the app before the worker has handled the tap, so keep
    // looking for a few seconds each time the app opens or comes forward.
    let polling = 0;
    const watch = () => {
      if (document.visibilityState !== "visible") return;
      window.clearInterval(polling);
      const until = Date.now() + 8000;
      void takePending();
      polling = window.setInterval(() => {
        if (Date.now() > until) return window.clearInterval(polling);
        void takePending().then((done) => done && window.clearInterval(polling));
      }, 400);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    navigator.serviceWorker.startMessages?.();
    document.addEventListener("visibilitychange", watch);
    window.addEventListener("pageshow", watch);
    watch();
    const cleanup = () => {
      window.clearInterval(polling);
      navigator.serviceWorker.removeEventListener("message", onMessage);
      document.removeEventListener("visibilitychange", watch);
      window.removeEventListener("pageshow", watch);
    };

    if (document.readyState === "complete") { register(); return cleanup; }
    window.addEventListener("load", register);
    return () => { cleanup(); window.removeEventListener("load", register); };
  }, []);

  return null;
}
