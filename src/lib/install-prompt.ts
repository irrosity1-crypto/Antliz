import { useSyncExternalStore } from "react";

/**
 * The browser's "install this app" offer, kept for whoever wants it.
 *
 * Chrome fires `beforeinstallprompt` once, early in the page's life. A screen
 * that starts listening only when it mounts — Settings, reached by navigating
 * — has usually missed it, and then the only way back onto the home screen is
 * the browser menu. So this listens from the moment the shell loads (the setup
 * gate imports it) and holds on to the event until it is used or the app is
 * installed.
 *
 * iPhones never fire it; there, adding to the home screen is always Safari's
 * Share menu.
 */
export type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let saved: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    saved = e as InstallPrompt;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    saved = null;
    notify();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The saved offer, or null. A prompt can be shown once, so `clear` after use. */
export function useSavedInstallPrompt(): {
  prompt: InstallPrompt | null;
  clear: () => void;
} {
  const prompt = useSyncExternalStore(
    subscribe,
    () => saved,
    () => null,
  );
  return {
    prompt,
    clear: () => {
      saved = null;
      notify();
    },
  };
}
