"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { haptics } from "@/motion/haptics";

/**
 * One tap buzzes their phone. Hearts float up from the button. You can write a
 * little note with it, which shows on *their* card; theirs shows on yours.
 * Everything starts again at midnight.
 */
export function Nudge({ partnerName, received, sent: sentToday, theirNote, myNote }: {
  partnerName: string;
  received: number;
  sent: number;
  theirNote: string | null;
  myNote: string | null;
}) {
  const [hearts, setHearts] = useState<{ id: number; dx: number; e: string }[]>([]);
  const [sent, setSent] = useState(sentToday);
  const [mine, setMine] = useState(myNote);
  const [draft, setDraft] = useState("");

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
    const note = draft.trim();
    if (note) { setMine(note); setDraft(""); }
    void api("/nudge", { method: "POST", json: note ? { note } : {} }).catch(() => {});
  }

  return (
    <section className="relative flex flex-col gap-4 overflow-visible rounded-3xl bg-gradient-to-tr from-flame-500 to-flame-400 p-5 text-white shadow-md">
      <div className="flex items-center gap-4">
        <div className="flex flex-1 flex-col gap-1">
          <h2 className="font-display text-headline-sm">
            {received > 0 ? `${partnerName} is thinking of you 🥹` : `Thinking of ${partnerName}?`}
          </h2>
          {theirNote && <p className="text-title-md">&ldquo;{theirNote}&rdquo;</p>}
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
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); send(); }}
        className="flex items-center gap-2 rounded-full bg-white/20 py-1 pl-4 pr-1"
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={200}
          placeholder={`Write something for ${partnerName}…`}
          aria-label={`Note for ${partnerName}`}
          className="min-w-0 flex-1 bg-transparent py-2 text-body-md text-white outline-none placeholder:text-white/70"
        />
        <button type="submit" disabled={!draft.trim()} className="rounded-full bg-white px-4 py-2 text-label-lg text-flame-600 disabled:opacity-50">
          Send
        </button>
      </form>
      {mine && <p className="-mt-2 text-body-sm opacity-90">You wrote: &ldquo;{mine}&rdquo;</p>}
    </section>
  );
}
