"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";

export type PlayProgress = { level: number; count: number; per: number | null; partnerLevel: number };

/** Level and play count for a game that levels up by playing. */
export function usePlayLevel(kind: string) {
  const [progress, setProgress] = useState<PlayProgress | null>(null);
  const load = useCallback(async () => {
    const res = await api<{ mine: { level: number; count: number; per: number | null }; partner: { level: number } }>(`/games/progress?kind=${kind}`).catch(() => null);
    if (res) setProgress({ level: res.mine.level, count: res.mine.count, per: res.mine.per, partnerLevel: res.partner.level });
  }, [kind]);
  useEffect(() => void load(), [load]);

  /** Count one play (solo-played games only); returns true on a level-up. */
  const tick = useCallback(async () => {
    const res = await api<{ level: number; leveledUp: boolean }>("/games/progress", { method: "POST", json: { kind, tick: true } }).catch(() => null);
    await load();
    return Boolean(res?.leveledUp);
  }, [kind, load]);

  const toNext = progress?.per ? progress.per - (progress.count % progress.per) : null;
  return { progress, reload: load, tick, toNext };
}

/** Put a card, roll or spin into your chat, so the other one can answer it there. */
export function sendToChat(body: string) {
  return api("/chat/messages", {
    method: "POST",
    json: { body, clientKey: `game-${Date.now()}-${Math.random().toString(36).slice(2, 10)}` },
  });
}
