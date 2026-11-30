"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { EMOJI_GROUPS, recentEmoji, rememberEmoji } from "@/lib/emoji";

export function EmojiPicker({ onPick, dark = false }: { onPick: (emoji: string) => void; dark?: boolean }) {
  const [recent, setRecent] = useState<string[]>([]);
  const [tab, setTab] = useState("love");
  useEffect(() => {
    const r = recentEmoji();
    setRecent(r);
    if (r.length) setTab("recent");
  }, []);

  const groups = [{ key: "recent", icon: "", label: "Recent", emoji: recent }, ...EMOJI_GROUPS];
  const active = groups.find((g) => g.key === tab) ?? groups[1]!;

  return (
    <div className={"flex h-64 flex-col overflow-hidden rounded-2xl " + (dark ? "bg-nebula-800" : "bg-surface")}>
      <div className="no-scrollbar flex shrink-0 gap-1 overflow-x-auto border-b border-line px-2 py-1.5">
        {groups.map((g) => (
          <button
            key={g.key}
            type="button"
            aria-label={g.label}
            onClick={() => setTab(g.key)}
            className={"az-emoji grid size-9 shrink-0 place-items-center rounded-xl text-xl " + (tab === g.key ? "bg-accent-tint" : "")}
          >
            {g.key === "recent" ? <Clock size={18} className="text-ink-muted" /> : g.icon}
          </button>
        ))}
      </div>
      <div className="az-emoji grid flex-1 grid-cols-8 content-start gap-0.5 overflow-y-auto p-2 text-2xl">
        {active.emoji.length === 0 && <p className="col-span-8 p-4 text-center text-body-sm text-ink-muted">Emoji you use will show here.</p>}
        {active.emoji.map((e) => (
          <button
            key={e}
            type="button"
            onClick={() => { rememberEmoji(e); onPick(e); }}
            className="grid aspect-square place-items-center rounded-lg transition-transform active:scale-90"
          >
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}
