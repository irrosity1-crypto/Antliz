"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Menu } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { MORE, TABS, isActive } from "@/components/shell/nav";
import { haptics } from "@/motion/haptics";

// Nova's floating pill: four places you open daily, and "More" for the rest.
export function BottomNav({ unread: initial }: { unread: number }) {
  const pathname = usePathname();
  // The layout only renders once, so the count is kept live here: refreshed on
  // every screen change, when the app comes back to the front, and every 10s.
  const [unread, setUnread] = useState(initial);
  const refresh = useCallback(async () => {
    const res = await api<{ unread: number }>("/chat/unread").catch(() => null);
    if (res) setUnread(res.unread);
  }, []);
  useEffect(() => void refresh(), [pathname, refresh]);
  useEffect(() => {
    const t = window.setInterval(() => document.visibilityState === "visible" && void refresh(), 10_000);
    const onVis = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => { window.clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [refresh]);
  const [more, setMore] = useState(false);
  const moreActive = MORE.some((m) => isActive(pathname, m.href));

  // Chat and the vault are full-screen, like a messenger: no tab bar under the
  // composer. (They also sit inside the page wrapper's stacking context, so
  // z-index alone cannot lift them above this bar.)
  if (isActive(pathname, "/chat") || isActive(pathname, "/vault")) return null;
  // Inside a game the whole board needs the screen; the page has its own back link.
  if (pathname.startsWith("/games/")) return null;

  return (
    <>
      <Sheet open={more} onClose={() => setMore(false)} label="More">
        <nav className="flex flex-col">
          {MORE.map(({ href, label, hint, Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => { haptics.tap(); setMore(false); }}
              className="flex items-center gap-4 rounded-2xl px-4 py-3 transition-colors hover:bg-surface-low"
            >
              <span className="grid size-10 place-items-center rounded-full bg-accent-tint text-accent"><Icon size={20} /></span>
              <span className="flex flex-col">
                <span className="text-title-md text-ink">{label}</span>
                <span className="text-body-sm text-ink-muted">{hint}</span>
              </span>
            </Link>
          ))}
        </nav>
      </Sheet>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-5 pb-safe">
        <nav aria-label="Sections" className="pointer-events-auto mb-3 flex h-16 w-full max-w-md items-center justify-between rounded-full bg-surface/85 px-2 shadow-lg backdrop-blur-xl">
          {TABS.map(({ href, label, Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                onClick={() => haptics.tap()}
                className="relative flex h-full flex-1 flex-col items-center justify-center gap-0.5 rounded-full"
                style={{ color: active ? "var(--ll-accent)" : "var(--ll-ink-muted)" }}
              >
                <Icon size={22} strokeWidth={active ? 2.3 : 1.8} />
                <span className={"text-label-sm " + (active ? "font-bold" : "font-semibold")}>{label}</span>
                {href === "/chat" && unread > 0 && (
                  <span className="absolute right-[22%] top-2 grid min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-on-accent">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => { haptics.tap(); setMore(true); }}
            className="flex h-full flex-1 flex-col items-center justify-center gap-0.5 rounded-full"
            style={{ color: moreActive ? "var(--ll-accent)" : "var(--ll-ink-muted)" }}
          >
            <Menu size={22} strokeWidth={moreActive ? 2.3 : 1.8} />
            <span className={"text-label-sm " + (moreActive ? "font-bold" : "font-semibold")}>More</span>
          </button>
        </nav>
      </div>
    </>
  );
}
