"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell as BellIcon, CheckCheck } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { isActive } from "@/components/shell/nav";
import { api } from "@/lib/api";
import { haptics } from "@/motion/haptics";

type Item = { id: string; title: string; body: string; url: string; tag: string; source: string; mediaId: string | null; createdAt: string; read: boolean };

function ago(iso: string) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** Keep the number on the home-screen icon in step with the bell. */
function setBadge(n: number) {
  const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  try {
    if (n > 0) void nav.setAppBadge?.(n);
    else void nav.clearAppBadge?.();
  } catch {
    // Not supported here.
  }
}

/** The bell: everything that happened while you weren't looking. */
export function Bell() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [unread, setUnread] = useState(0);
  const [ring, setRing] = useState(false);

  const load = useCallback(async () => {
    const res = await api<{ unread: number; items: Item[] }>("/notifications").catch(() => null);
    if (!res) return;
    setItems(res.items);
    setUnread((prev) => {
      if (res.unread > prev) {
        setRing(true);
        window.setTimeout(() => setRing(false), 900);
      }
      return res.unread;
    });
    setBadge(res.unread);
  }, []);

  useEffect(() => {
    void load();
    const t = window.setInterval(() => document.visibilityState === "visible" && void load(), 15_000);
    const onVis = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [load]);

  // Opening a screen catches up immediately (e.g. after acting on something).
  useEffect(() => void load(), [pathname, load]);

  async function openItem(item: Item) {
    setOpen(false);
    if (!item.read) {
      setItems((list) => list.map((i) => (i.id === item.id ? { ...i, read: true } : i)));
      const res = await api<{ unread: number }>("/notifications", { method: "POST", json: { id: item.id } }).catch(() => null);
      if (res) { setUnread(res.unread); setBadge(res.unread); }
    }
    router.push(item.url);
  }

  async function readAll() {
    setItems((list) => list.map((i) => ({ ...i, read: true })));
    setUnread(0);
    setBadge(0);
    await api("/notifications", { method: "POST", json: { all: true } }).catch(() => {});
  }

  // Chat and the vault are full-screen with their own headers.
  if (isActive(pathname, "/chat") || isActive(pathname, "/vault")) return null;

  return (
    <>
      <div className="pointer-events-none sticky top-0 z-40 -mb-2 flex justify-end pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button
          type="button"
          aria-label={unread ? `${unread} new notifications` : "Notifications"}
          onClick={() => { haptics.tap(); setOpen(true); void load(); }}
          className={"pointer-events-auto relative grid size-11 place-items-center rounded-full bg-surface/90 text-ink shadow-md backdrop-blur " + (ring ? "ll-shake" : "")}
        >
          <BellIcon size={21} />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-on-accent ring-2 ring-[var(--ll-bg)]">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </button>
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} label="Notifications">
        <div className="flex items-center justify-between px-3 pb-2 pt-2">
          <h2 className="font-display text-headline-sm text-ink">Notifications</h2>
          {unread > 0 && (
            <button type="button" onClick={() => void readAll()} className="flex items-center gap-1 text-label-lg text-accent">
              <CheckCheck size={16} /> Mark all read
            </button>
          )}
        </div>
        {items.length === 0 ? (
          <p className="px-4 py-10 text-center text-body-md text-ink-muted">Nothing yet. When one of you plays, posts or plans something, it shows up here 🔔</p>
        ) : (
          <ul className="flex flex-col">
            {items.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => void openItem(item)} className={"flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-left transition-colors hover:bg-surface-low " + (item.read ? "" : "bg-accent-tint/40")}>
                  <span className={"mt-1.5 size-2.5 shrink-0 rounded-full " + (item.read ? "bg-transparent" : "bg-accent")} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="az-emoji text-label-sm uppercase tracking-wide text-ink-muted">{item.source}</span>
                    <span className={"text-body-md " + (item.read ? "text-ink-secondary" : "font-semibold text-ink")}>{item.title}</span>
                    {item.body && <span className="line-clamp-2 text-body-md text-ink-secondary">{item.body}</span>}
                  </span>
                  {item.mediaId && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={`/api/v1/media/${item.mediaId}`} alt="" loading="lazy" className="size-14 shrink-0 rounded-xl object-cover shadow-sm" />
                  )}
                  <span className="shrink-0 text-label-sm text-ink-muted">{ago(item.createdAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    </>
  );
}
