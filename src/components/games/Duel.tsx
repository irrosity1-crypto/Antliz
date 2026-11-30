"use client";

import { useCallback, useEffect, useState } from "react";
import { Swords } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { LOWER_WINS, type DuelGame, type DuelState, type GameDto } from "@/lib/games";

export type ActiveDuel = { id: string; level: number; seed: number; target: number };

/** Fresh seed for a level you start yourself (so it can become a duel). */
export const newSeed = () => Math.floor(Math.random() * 2 ** 31);

const fmt = (game: DuelGame, n: number) => (game === "memory" ? `${n} moves` : game === "emojiquiz" ? `${n}/5` : n.toLocaleString());

/**
 * Duels for one levelled game: the challenge waiting for you (if any), and
 * how the last few went.
 */
export function DuelPanel({ game, me, partner, onPlay }: {
  game: DuelGame;
  me: { id: string };
  partner: { id: string; name: string };
  onPlay: (duel: ActiveDuel) => void;
}) {
  const [incoming, setIncoming] = useState<GameDto | null>(null);
  const [recent, setRecent] = useState<GameDto[]>([]);

  const load = useCallback(async () => {
    const res = await api<{ open: GameDto[]; recent: GameDto[] }>("/games?kind=duel").catch(() => null);
    if (!res) return;
    const mineToPlay = res.open.find((g) => {
      const s = g.state as DuelState;
      return s.game === game && s.challengerId !== me.id && s.scores[me.id] === undefined;
    });
    setIncoming(mineToPlay ?? null);
    setRecent(res.recent.filter((g) => (g.state as DuelState).game === game && Object.keys((g.state as DuelState).scores).length === 2).slice(0, 3));
  }, [game, me.id]);

  useEffect(() => void load(), [load]);

  const s = incoming?.state as DuelState | undefined;
  return (
    <div className="flex flex-col gap-2">
      {s && incoming && (
        <div className="ll-rise flex items-center gap-3 rounded-3xl bg-gradient-to-r from-nebula-600 to-flame-500 p-4 text-white shadow-md">
          <Swords className="shrink-0" />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-title-md">{partner.name} challenged you!</span>
            <span className="text-body-sm opacity-90">Level {s.level} · beat {fmt(game, s.scores[s.challengerId]!)}</span>
          </div>
          <Button variant="quiet" size="sm" onClick={() => onPlay({ id: incoming.id, level: s.level, seed: s.seed, target: s.scores[s.challengerId]! })}>Play</Button>
        </div>
      )}
      {recent.map((g) => {
        const d = g.state as DuelState;
        const mine = d.scores[me.id]!;
        const theirs = d.scores[partner.id]!;
        const won = LOWER_WINS[game] ? mine < theirs : mine > theirs;
        return (
          <div key={g.id} className="flex items-center justify-between rounded-2xl bg-surface px-4 py-2.5 text-body-sm shadow-sm">
            <span className="text-ink-secondary">⚔️ Level {d.level}</span>
            <span className="text-ink">You {fmt(game, mine)} · {partner.name} {fmt(game, theirs)}</span>
            <span className="az-emoji">{mine === theirs ? "🤝" : won ? "🏆" : "😅"}</span>
          </div>
        );
      })}
    </div>
  );
}

/** "Challenge them" after finishing a level: they get the same board. */
export function ChallengeButton({ game, level, seed, score, partnerName }: { game: DuelGame; level: number; seed: number; score: number; partnerName: string }) {
  const [sent, setSent] = useState(false);
  return (
    <Button
      variant="secondary"
      className="w-full"
      disabled={sent}
      onClick={async () => {
        await api("/games", { method: "POST", json: { kind: "duel", game, level, seed, score } }).catch(() => {});
        setSent(true);
      }}
    >
      <Swords size={18} /> {sent ? `Sent! ${partnerName} has been notified` : `Challenge ${partnerName} to beat this`}
    </Button>
  );
}

/** Submit your score on a duel you were challenged to. */
export function answerDuel(id: string, score: number) {
  return api(`/games/${id}`, { method: "POST", json: { score } }).catch(() => {});
}

/** The line shown at the end of a duel you just played. */
export function duelVerdict(game: DuelGame, mine: number, target: number, partnerName: string) {
  const won = LOWER_WINS[game] ? mine < target : mine > target;
  if (mine === target) return `It's a tie with ${partnerName} 🤝`;
  return won ? `You beat ${partnerName}! 🏆 (${fmt(game, target)})` : `${partnerName} wins this one 😅 (${fmt(game, target)})`;
}
