import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PageTitle } from "@/components/shell/PageTitle";
import { requirePair } from "@/server/auth/guard";
import { db } from "@/server/db";
import { GAMES } from "@/lib/game-list";
import type { DuelState, KnowMeState, ThisOrThatState, TicTacToeState } from "@/lib/games";

export const metadata = { title: "Games" };

const DUEL_TITLES = { gems: "Love Gems", memory: "Memory Match", emojiquiz: "Emoji Quiz" } as const;

export default async function GamesPage() {
  const { me, partner } = await requirePair();
  const them = partner?.displayName ?? "They";

  // Everything currently waiting on you, across every two-player game.
  const open = await db.game.findMany({ where: { status: "open" }, orderBy: { updatedAt: "desc" } });
  const yourTurn: { href: string; title: string; detail: string }[] = [];
  for (const g of open) {
    const s = g.state as unknown;
    if (g.kind === "tictactoe") {
      const t = s as TicTacToeState;
      if (!t.winner && t.turn === me.id) yourTurn.push({ href: "/games/tictactoe", title: "❌⭕ Tic-tac-toe", detail: `${them} played. Your move!` });
    } else if (g.kind === "knowme") {
      const k = s as KnowMeState;
      if (k.subjectId === me.id && !k.answers) yourTurn.push({ href: "/games/knowme", title: "🤔 How well do you know me?", detail: "Finish answering about yourself" });
      if (k.subjectId !== me.id && k.answers && !k.guesses) yourTurn.push({ href: "/games/knowme", title: "🤔 How well do you know me?", detail: `Guess ${them}'s answers` });
    } else if (g.kind === "thisorthat") {
      const t = s as ThisOrThatState;
      if (!t.picks[me.id]) yourTurn.push({ href: "/games/thisorthat", title: "⚡ This or That", detail: t.picks[partner?.id ?? ""] ? `${them} answered. Your turn!` : "10 quick choices waiting" });
    } else if (g.kind === "duel") {
      const d = s as DuelState;
      if (d.challengerId !== me.id && d.scores[me.id] === undefined) {
        yourTurn.push({ href: `/games/${d.game}`, title: `⚔️ ${DUEL_TITLES[d.game]} duel`, detail: `${them} challenged you on level ${d.level}` });
      }
    }
  }

  return (
    <>
      <PageTitle title="Games" subtitle="Play together, even when you're apart." />
      {yourTurn.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="flex items-center gap-2 text-label-md uppercase text-accent">
            <span className="size-2 animate-pulse rounded-full bg-accent" /> Your turn
          </h2>
          {yourTurn.map((t, i) => (
            <Link key={i} href={t.href} className="ll-rise flex items-center gap-3 rounded-3xl bg-surface p-4 shadow-sm ring-2 ring-accent/30">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="az-emoji text-title-md text-ink">{t.title}</span>
                <span className="text-body-sm text-ink-secondary">{t.detail}</span>
              </span>
              <ChevronRight className="text-accent" />
            </Link>
          ))}
        </section>
      )}
      <div data-reveal-stagger className="grid grid-cols-2 gap-3">
        {GAMES.map((g) => (
          <Link key={g.slug} href={`/games/${g.slug}`} className={"flex min-h-40 flex-col justify-between gap-3 rounded-3xl bg-gradient-to-br p-4 text-white shadow-md transition-transform active:scale-[0.98] " + g.tone}>
            <span className="az-emoji text-4xl">{g.emoji}</span>
            <span className="flex flex-col gap-1">
              <span className="font-display text-title-md leading-tight">{g.title}</span>
              <span className="text-body-sm opacity-90">{g.blurb}</span>
              <span className="mt-1 w-fit rounded-full bg-white/20 px-2 py-0.5 text-label-sm">{g.tag}</span>
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
