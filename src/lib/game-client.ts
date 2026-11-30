"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { renderCard, type CardOpts } from "@/lib/card-image";
import { viaKey, type ChatSource } from "@/lib/chat-source";
import { uploadMedia } from "@/lib/upload";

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

/**
 * Put a card, roll or spin into the chat as a picture, labelled with the game
 * it came from, with a short caption so the notification says what it is.
 */
export async function sendCard(source: ChatSource, card: CardOpts, caption: string) {
  const blob = await renderCard(card);
  const media = await uploadMedia(blob);
  return api("/chat/messages", { method: "POST", json: { body: caption, mediaIds: [media.id], clientKey: viaKey(source) } });
}
