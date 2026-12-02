"use client";

import { useRef, useState, type ReactNode } from "react";
import { Reply } from "lucide-react";
import { haptics } from "@/motion/haptics";
import { isJumboEmoji } from "@/lib/emoji";
import { Ticks, type TickState } from "@/components/chat/Ticks";
import { timeLabel } from "@/components/chat/time";

type Props = {
  mine: boolean;
  grouped: boolean;
  body: string | null;
  createdAt: string;
  edited?: boolean;
  tick?: TickState;
  replyTo?: { authorName: string; excerpt: string; mine: boolean; thumb?: string | null } | null;
  /** Where it came from, when not typed in the chat. */
  via?: string | null;
  reactions?: { emoji: string; mine: boolean }[];
  /** Photos, videos, voice notes: drawn above the text. */
  children?: ReactNode;
  dark?: boolean;
  onReply?: () => void;
  onActions?: () => void;
  onRetry?: () => void;
};

const LONG_PRESS_MS = 420;
const SWIPE_REPLY_PX = 64;

/**
 * One message, WhatsApp-style: yours on the right in coral, hers on the left in
 * lilac, with a tail on the first of a run. Swipe right to reply, long-press
 * (or right-click) for reactions and actions.
 */
export function Bubble(p: Props) {
  const press = useRef<number | undefined>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  // A long-press or swipe shouldn't also count as a tap on a photo inside.
  const swallowClick = useRef(false);
  const [dx, setDx] = useState(0);
  const jumbo = p.body && !p.children && !p.replyTo ? isJumboEmoji(p.body) : false;

  function down(e: React.PointerEvent) {
    start.current = { x: e.clientX, y: e.clientY };
    swallowClick.current = false;
    press.current = window.setTimeout(() => {
      swallowClick.current = true;
      haptics.softThud();
      p.onActions?.();
      start.current = null;
    }, LONG_PRESS_MS);
  }
  function move(e: React.PointerEvent) {
    if (!start.current) return;
    const x = e.clientX - start.current.x;
    const y = e.clientY - start.current.y;
    if (Math.abs(x) > 8 || Math.abs(y) > 8) window.clearTimeout(press.current);
    if (Math.abs(x) > 12) swallowClick.current = true;
    if (p.onReply && x > 0 && Math.abs(y) < 30) setDx(Math.min(x, SWIPE_REPLY_PX + 16));
  }
  function up() {
    window.clearTimeout(press.current);
    if (dx >= SWIPE_REPLY_PX) { haptics.tap(); p.onReply?.(); }
    setDx(0);
    start.current = null;
  }

  const tone = p.mine
    ? p.dark ? "bg-flame-700 text-white" : "bg-flame-100 text-ink"
    : p.dark ? "bg-nebula-700 text-white" : "bg-surface text-ink";
  const tail = p.grouped ? "" : p.mine ? "rounded-tr-md" : "rounded-tl-md";

  return (
    <div className={"relative flex " + (p.mine ? "justify-end " : "justify-start ") + (p.grouped ? "mt-0.5" : "mt-2.5")}>
      <span
        aria-hidden
        className="absolute left-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-surface-elevated text-ink-muted"
        style={{ opacity: dx / SWIPE_REPLY_PX, transform: `translateY(-50%) scale(${0.6 + Math.min(dx / SWIPE_REPLY_PX, 1) * 0.4})` }}
      >
        <Reply size={16} />
      </span>
      <div
        className={"flex max-w-[82%] flex-col " + (p.mine ? "items-end" : "items-start")}
        style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: dx ? "none" : "transform 200ms var(--ll-ease-out)" }}
      >
        <div
          role="button"
          tabIndex={0}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onPointerLeave={() => window.clearTimeout(press.current)}
          onClickCapture={(e) => { if (swallowClick.current) { e.preventDefault(); e.stopPropagation(); swallowClick.current = false; } }}
          onContextMenu={(e) => { e.preventDefault(); p.onActions?.(); }}
          onKeyDown={(e) => e.key === "Enter" && p.onActions?.()}
          className={
            "relative flex select-none flex-col gap-1 rounded-[1.15rem] text-body-lg shadow-sm touch-pan-y " +
            (jumbo ? "bg-transparent px-1 shadow-none " : `${tone} ${tail} px-2.5 pb-1.5 pt-1.5 `) +
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          }
        >
          {p.via && (
            <span className="az-emoji w-fit rounded-full bg-black/10 px-2 py-0.5 text-label-sm opacity-80">via {p.via}</span>
          )}
          {p.replyTo && (
            <span className={"flex items-center gap-2 rounded-lg border-l-4 px-2.5 py-1 " + (p.replyTo.mine ? "border-accent bg-black/5" : "border-nebula-500 bg-black/5")}>
              <span className="flex min-w-0 flex-1 flex-col">
              <span className={"text-label-lg " + (p.replyTo.mine ? "text-accent" : "text-nebula-500")}>{p.replyTo.authorName}</span>
              <span className="line-clamp-2 text-body-sm opacity-80">{p.replyTo.excerpt}</span>
              </span>
              {p.replyTo.thumb && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={p.replyTo.thumb} alt="" className="size-11 shrink-0 rounded-md object-cover" />
              )}
            </span>
          )}
          {p.children}
          {p.body && (
            <span className={"whitespace-pre-wrap break-words px-1 " + (jumbo ? "text-5xl leading-tight" : "")}>
              {p.body}
            </span>
          )}
          <span className={"flex items-center gap-1 self-end px-1 text-[11px] leading-none " + (p.dark ? "text-white/60" : "text-ink-muted")}>
            {p.edited && <span>edited</span>}
            <span>{timeLabel(p.createdAt)}</span>
            {p.mine && p.tick && <Ticks state={p.tick} />}
          </span>
        </div>
        {p.tick === "failed" && (
          <button type="button" onClick={p.onRetry} className="mt-1 text-label-sm text-error">Not sent. Tap to retry</button>
        )}
        {p.reactions && p.reactions.length > 0 && (
          <span className="az-emoji -mt-1.5 flex gap-0.5 rounded-full bg-surface px-1.5 py-0.5 text-sm shadow-sm ring-2 ring-[var(--ll-bg)]">
            {p.reactions.map((r, i) => <span key={i}>{r.emoji}</span>)}
          </span>
        )}
      </div>
    </div>
  );
}
