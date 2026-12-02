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
  try { localStorage.removeItem(CHAT_KEY); } catch { /* blocked */ }
  navigator.serviceWorker?.controller?.postMessage({ type: "forget-pages" });
}
