"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { haptics } from "@/motion/haptics";

/**
 * One tap buzzes their phone. Hearts float up from the button. The card leads
 * with what *they* sent you; your own taps show on their screen. Both counts
 * start again at midnight.
 */
export function Nudge({ partnerName, received, sent: sentToday }: { partnerName: string; received: number; sent: number }) {
  const [hearts, setHearts] = useState<{ id: number; dx: number; e: string }[]>([]);
  const [sent, setSent] = useState(sentToday);

  function send() {
    haptics.ceremonyRipple();
    const burst = Array.from({ length: 7 }, (_, i) => ({
      id: Date.now() + i,
      dx: Math.round((Math.random() - 0.5) * 140),
      e: ["💗", "💖", "💕", "❤️", "😘"][i % 5]!,
    }));
    setHearts((h) => [...h, ...burst]);
    window.setTimeout(() => setHearts((h) => h.filter((x) => !burst.includes(x))), 1500);
    setSent((n) => n + 1);
    void api("/nudge", { method: "POST" }).catch(() => {});
  }

  return (
    <section className="relative flex items-center gap-4 overflow-visible rounded-3xl bg-gradient-to-tr from-flame-500 to-flame-400 p-5 text-white shadow-md">
      <div className="flex flex-1 flex-col gap-1">
        <h2 className="font-display text-headline-sm">
          {received > 0 ? `${partnerName} is thinking of you 🥹` : `Thinking of ${partnerName}?`}
        </h2>
        <p className="text-body-sm opacity-90">
          {received > 0
            ? `${received === 1 ? "Once" : `${received} times`} today. Send one back?`
            : "Send a little buzz to their phone."}
          {sent > 0 && ` · You sent ${sent} today`}
        </p>
      </div>
      <button
        type="button"
        onClick={send}
        aria-label={`Send ${partnerName} a heart`}
        className="az-emoji relative grid size-16 shrink-0 place-items-center rounded-full bg-white/20 text-3xl shadow-lg transition-transform active:scale-90"
      >
        💗
        {hearts.map((h) => (
          <span key={h.id} aria-hidden className="az-heart pointer-events-none absolute text-2xl" style={{ ["--dx" as string]: `${h.dx}px` }}>{h.e}</span>
        ))}
      </button>
    </section>
  );
}
