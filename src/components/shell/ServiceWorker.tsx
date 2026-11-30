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

    if (document.readyState === "complete") register();
    else {
      window.addEventListener("load", register);
      return () => window.removeEventListener("load", register);
    }
  }, []);

  return null;
}
