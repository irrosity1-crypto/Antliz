/**
 * What's kept on the phone so the app still works with no data: the last chat
 * messages here, and each tab's last page in the service worker. Never the vault.
 */

const CHAT_KEY = "az-chat-copy";
const KEEP = 150;

export function loadChatCopy<T>(): T[] {
  try {
    const raw = localStorage.getItem(CHAT_KEY);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

export function saveChatCopy<T>(messages: T[]) {
  try {
    localStorage.setItem(CHAT_KEY, JSON.stringify(messages.slice(-KEEP)));
  } catch {
    // Storage full or blocked: the chat still works online.
  }
}

/** On sign out: nothing from this account stays behind on the phone. */
export function forgetOfflineCopies() {
  try {
    for (const k of Object.keys(localStorage)) if (k === CHAT_KEY || k.startsWith("az-kept:")) localStorage.removeItem(k);
  } catch { /* blocked */ }
  void window.caches?.delete(PAGES);
  navigator.serviceWorker?.controller?.postMessage({ type: "forget-pages" });
}

// Must match PAGES and TAB_PATHS in public/service-worker.js.
const PAGES = "az-pages";
export const TAB_PATHS = ["/home", "/chat", "/gallery", "/plans", "/games", "/memories", "/letters", "/bucket", "/vault", "/settings"];
const keepable = (path: string) => TAB_PATHS.some((t) => path === t || path.startsWith(`${t}/`));

function due(path: string, everyMs: number) {
  try {
    const key = `az-kept:${path}`;
    if (Date.now() - Number(localStorage.getItem(key) ?? 0) < everyMs) return false;
    localStorage.setItem(key, String(Date.now()));
  } catch {
    // No storage: just refresh it.
  }
  return true;
}

/**
 * Save the latest copy of a tab, plus the scripts it runs on, so the service
 * worker can show it when there's no data. Done from the page (not the worker),
 * because iPhones stop a worker that's busy in the background.
 */
async function keepPage(path: string) {
  const res = await fetch(path, { credentials: "include", headers: { Accept: "text/html" } });
  if (!res.ok || res.redirected || !(res.headers.get("Content-Type") ?? "").includes("text/html")) return;
  const html = await res.clone().text();
  await (await caches.open(PAGES)).put(new Request(location.origin + path), res);
  // Fetching each script through the worker is what stores it (it caches /_next/static/ on the way).
  const found = html.match(/(?:\/_next\/)?static\/(?:chunks|css|media)\/[^"'\s\\]+?\.(?:js|css|woff2?)/g) ?? [];
  const assets = [...new Set(found.map((a) => (a.startsWith("/") ? a : `/_next/${a}`)))];
  await Promise.all(assets.map((a) => fetch(a).catch(() => null)));
}

/** The tab you're on (at most once a minute), and every tab at most every 30 minutes. */
export async function keepTabsOffline(current: string, all: boolean) {
  if (!("caches" in window) || !navigator.onLine || !navigator.serviceWorker?.controller) return;
  const queue = [...(keepable(current) && due(current, 60_000) ? [current] : []), ...(all ? TAB_PATHS.filter((t) => t !== current && due(t, 30 * 60_000)) : [])];
  for (const path of queue) await keepPage(path).catch(() => {});
}
