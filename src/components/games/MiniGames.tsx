"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { confetti } from "@/lib/confetti";
import type { GameDto, TicTacToeState } from "@/lib/games";
import { haptics } from "@/motion/haptics";

type People = { me: { id: string; name: string }; partner: { id: string; name: string } };

// ─── Tic-tac-toe, live between the two phones ────────────────────────────────

export function TicTacToe({ me, partner }: People) {
  const [game, setGame] = useState<GameDto | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await api<{ open: GameDto | null; recent: GameDto[] }>("/games?kind=tictactoe").catch(() => null);
    if (res) setGame(res.open ?? res.recent[0] ?? null);
  }, []);

  useEffect(() => {
    void load();
    const t = window.setInterval(load, 1500);
    return () => window.clearInterval(t);
  }, [load]);

  const s = game?.state as TicTacToeState | undefined;
  const myMark = s ? (s.x === me.id ? "x" : "o") : "x";
  const myTurn = Boolean(s && !s.winner && s.turn === me.id && game?.status === "open");

  useEffect(() => {
    if (s?.winner && s.winner !== "draw" && s.winner === myMark) confetti();
  }, [s?.winner, myMark]);

  async function start() {
    setBusy(true);
    const res = await api<{ game: GameDto }>("/games", { method: "POST", json: { kind: "tictactoe" } }).catch(() => null);
    if (res) setGame(res.game);
    setBusy(false);
  }

  async function play(cell: number) {
    if (!game || !s || !myTurn || s.board[cell]) return;
    haptics.tap();
    const board = [...s.board];
    board[cell] = myMark;
    setGame({ ...game, state: { ...s, board, turn: partner.id } });
    const res = await api<{ game: GameDto }>(`/games/${game.id}`, { method: "POST", json: { cell } }).catch(() => null);
    if (res) setGame(res.game);
  }

  const status = !s
    ? "Challenge them to a game"
    : s.winner === "draw"
      ? "It's a draw 🤝"
      : s.winner
        ? s.winner === myMark ? "You won! 🏆" : `${partner.name} won 😅`
        : myTurn ? "Your turn" : `Waiting for ${partner.name}...`;

  const glyph = (m: string) => (m === "x" ? "❌" : m === "o" ? "⭕" : "");

  return (
    <section className="flex flex-col items-center gap-6">
      <p className="text-headline-sm font-display text-ink">{status}</p>
      {s && (
        <p className="text-body-sm text-ink-muted">
          You are <span className="az-emoji">{glyph(myMark)}</span> · {partner.name} is <span className="az-emoji">{glyph(myMark === "x" ? "o" : "x")}</span>
        </p>
      )}
      <div className="grid w-full max-w-xs grid-cols-3 gap-2">
        {(s?.board ?? Array(9).fill("")).map((m, i) => (
          <button
            key={i}
            type="button"
            onClick={() => void play(i)}
            disabled={!myTurn || Boolean(m)}
            aria-label={`Square ${i + 1}`}
            className={"az-emoji grid aspect-square place-items-center rounded-2xl text-5xl shadow-sm transition-transform active:scale-95 " + (s?.line?.includes(i) ? "bg-amber-100" : "bg-surface")}
          >
            {glyph(m)}
          </button>
        ))}
      </div>
      {(!s || s.winner) && (
        <Button loading={busy} onClick={() => void start()}><RotateCcw size={18} /> {s ? "Rematch (you go first)" : "New game"}</Button>
      )}
    </section>
  );
}

// ─── Truth or dare ───────────────────────────────────────────────────────────

const DECK: Record<"sweet" | "funny" | "spicy", { truth: string[]; dare: string[] }> = {
  sweet: {
    truth: [
      "What's the moment you knew you loved me?", "What's your favourite thing about my smile?", "What's a dream you've never told me?",
      "What song makes you think of me?", "What's the nicest thing I've ever done for you?", "When did you last brag about me to someone?",
      "What's your favourite memory of our first month?", "What do you love most about my family?", "What would you name our first pet?",
      "What's something you want us to do this year?",
    ],
    dare: [
      "Send me a voice note saying three things you love about me.", "Write me a two-line poem right now.", "Change your phone wallpaper to a photo of us for a day.",
      "Plan our next date in the next 5 minutes.", "Send me a selfie making your best 'I miss you' face.", "Text my favourite emoji 20 times.",
      "Record yourself singing one line of our song.", "Describe our first date in exactly 10 words.", "Give me a nickname I've never heard before.",
      "Send me a screenshot of your most-used emojis.",
    ],
  },
  funny: {
    truth: [
      "What's the most embarrassing thing in your camera roll?", "What's the weirdest thing you've done when nobody was watching?", "What's a lie you told me that you still remember?",
      "Who was your most embarrassing crush?", "What's the worst outfit you've ever worn?", "What's your weirdest habit?",
      "What's the silliest thing that ever made you cry?", "What's the most ridiculous thing you've Googled?", "What's a song you secretly know every word to?",
      "Have you ever pretended to like a gift from me?",
    ],
    dare: [
      "Send me your worst selfie from the last month.", "Talk in an accent in the chat for the next 10 messages.", "Do 15 push-ups and send a video.",
      "Send me a voice note of your best animal impression.", "Let me choose your profile picture for a day.", "Dance for 30 seconds and send proof.",
      "Send the 5th photo in your camera roll.", "Speak only in emojis for the next five messages.", "Send a voice note of your best evil laugh.",
      "Tell me a joke so bad I groan.",
    ],
  },
  spicy: {
    truth: [
      "What's the first thing you'd do if I were next to you right now?", "What's your favourite memory of us alone?", "What's something about me that turns you on?",
      "What's a fantasy you've never told me?", "Where's the riskiest place you've wanted to kiss me?", "What outfit of mine do you love most?",
      "What's your favourite way for me to touch you?", "What's the most attractive thing I do without knowing?", "What do you think about when you miss me at night?",
      "What's one new thing you want to try together?",
    ],
    dare: [
      "Send me the flirtiest text you can write.", "Describe our perfect night together in three sentences.", "Send a voice note whispering something you want.",
      "Tell me exactly where you'd kiss me first.", "Send a photo in the outfit you know I love (in the vault 🔒).", "Plan a surprise for our next night together.",
      "Rate our last kiss and explain how to make it a 10.", "Tell me the moment you last thought about me like that.", "Write a three-line steamy story starring us.",
      "Send me a 'goodnight' I won't forget.",
    ],
  },
};

export function TruthOrDare() {
  const [level, setLevel] = useState<keyof typeof DECK>("sweet");
  const [card, setCard] = useState<{ type: "truth" | "dare"; text: string } | null>(null);
  const levels = useMemo(() => [["sweet", "💗 Sweet"], ["funny", "😂 Funny"], ["spicy", "🔥 Spicy"]] as const, []);

  function draw(type: "truth" | "dare") {
    haptics.tap();
    const pool = DECK[level][type];
    let text = pool[Math.floor(Math.random() * pool.length)]!;
    if (pool.length > 1) while (text === card?.text) text = pool[Math.floor(Math.random() * pool.length)]!;
    setCard({ type, text });
  }

  return (
    <section className="flex flex-col items-center gap-6">
      <div className="flex gap-2">
        {levels.map(([k, label]) => (
          <button key={k} type="button" onClick={() => setLevel(k)} className={"az-emoji rounded-full px-4 py-2 text-label-lg " + (level === k ? "bg-accent text-on-accent" : "bg-surface text-ink-secondary shadow-sm")}>
            {label}
          </button>
        ))}
      </div>
      <div className={"ll-rise flex min-h-56 w-full flex-col items-center justify-center gap-3 rounded-3xl p-8 text-center shadow-lg " + (card?.type === "dare" ? "bg-gradient-to-br from-flame-500 to-flame-400 text-white" : "bg-surface text-ink")} key={card?.text ?? "empty"}>
        {card ? (
          <>
            <span className="text-label-md uppercase opacity-70">{card.type}</span>
            <p className="font-display text-headline-md">{card.text}</p>
          </>
        ) : (
          <p className="text-body-lg text-ink-secondary">Pick truth or dare. Send your answer in chat 😉</p>
        )}
      </div>
      <div className="flex w-full gap-3">
        <Button variant="secondary" className="flex-1" onClick={() => draw("truth")}>Truth</Button>
        <Button className="flex-1" onClick={() => draw("dare")}>Dare</Button>
      </div>
    </section>
  );
}
