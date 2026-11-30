"use client";

import { useCallback, useEffect, useState } from "react";
import { Lock, RotateCcw, Send } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { confetti } from "@/lib/confetti";
import { sendToChat, usePlayLevel } from "@/lib/game-client";
import { TTT_GAMES_PER_MODE, TTT_MODES, type GameDto, type TicTacToeState } from "@/lib/games";
import { haptics } from "@/motion/haptics";

type People = { me: { id: string; name: string }; partner: { id: string; name: string } };

// ─── Tic-tac-toe, live between the two phones, with bigger boards to unlock ──

export function TicTacToe({ me, partner }: People) {
  const [game, setGame] = useState<GameDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState(0);
  const { progress, reload } = usePlayLevel("tictactoe");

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
  const size = s?.size ?? 3;
  const myMark = s ? (s.x === me.id ? "x" : "o") : "x";
  const myTurn = Boolean(s && !s.winner && s.turn === me.id && game?.status === "open");
  const played = (progress?.level ?? 1) - 1;
  const unlocked = Math.min(TTT_MODES.length, 1 + Math.floor(played / TTT_GAMES_PER_MODE));

  useEffect(() => {
    if (s?.winner) void reload();
    if (s?.winner && s.winner !== "draw" && s.winner === myMark) confetti();
  }, [s?.winner, myMark, reload]);

  async function start() {
    setBusy(true);
    const res = await api<{ game: GameDto }>("/games", { method: "POST", json: { kind: "tictactoe", mode } }).catch(() => null);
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
  const finished = !s || Boolean(s.winner);
  const cellText = size <= 3 ? "text-5xl" : size === 4 ? "text-4xl" : size === 5 ? "text-3xl" : "text-2xl";

  return (
    <section className="flex flex-col items-center gap-5">
      <p className="font-display text-headline-sm text-ink">{status}</p>
      {s && (
        <p className="text-body-sm text-ink-muted">
          {TTT_MODES.find((m) => m.size === size)?.label ?? "Classic"} · you are <span className="az-emoji">{glyph(myMark)}</span>
        </p>
      )}
      <div className="grid w-full max-w-sm gap-1.5" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>
        {(s?.board ?? Array(9).fill("")).map((m, i) => (
          <button
            key={i}
            type="button"
            onClick={() => void play(i)}
            disabled={!myTurn || Boolean(m)}
            aria-label={`Square ${i + 1}`}
            className={"az-emoji grid aspect-square place-items-center rounded-xl shadow-sm transition-transform active:scale-95 " + cellText + " " + (s?.line?.includes(i) ? "bg-amber-100" : "bg-surface")}
          >
            {glyph(m)}
          </button>
        ))}
      </div>
      {finished && (
        <div className="flex w-full flex-col gap-2">
          <p className="text-label-md uppercase text-ink-muted">Choose a board</p>
          <div className="grid grid-cols-2 gap-2">
            {TTT_MODES.map((m, i) => {
              const locked = i >= unlocked;
              const gamesLeft = i * TTT_GAMES_PER_MODE - played;
              return (
                <button
                  key={m.label}
                  type="button"
                  disabled={locked}
                  onClick={() => setMode(i)}
                  className={"flex flex-col items-start gap-0.5 rounded-2xl px-3 py-2.5 text-left shadow-sm " + (mode === i ? "bg-accent text-on-accent" : locked ? "bg-surface-high text-ink-muted" : "bg-surface text-ink")}
                >
                  <span className="flex items-center gap-1 text-label-lg">{locked && <Lock size={12} />}{m.label}</span>
                  <span className="text-label-sm opacity-80">{locked ? `${gamesLeft} more game${gamesLeft === 1 ? "" : "s"} to unlock` : `${m.win} in a row wins`}</span>
                </button>
              );
            })}
          </div>
          <Button loading={busy} onClick={() => void start()}><RotateCcw size={18} /> {s ? "New game (you go first)" : "Start game"}</Button>
        </div>
      )}
    </section>
  );
}

// ─── Truth or dare: decks unlock as you play; send cards to each other ───────

type Deck = "sweet" | "funny" | "spicy" | "wild";

const DECK: Record<Deck, { truth: string[]; dare: string[] }> = {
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
  wild: {
    truth: [
      "What's the boldest thing you'd do for me?", "What's a secret you've kept the longest?", "What's one rule you'd break with me?",
      "What's the craziest place you'd travel with me tomorrow?", "What's something you've never admitted wanting?", "What's the wildest dream you've had about us?",
      "If we had one night with no limits, what would we do?", "What do you want me to do more of in bed?", "What's a fantasy location for us?",
      "What would you never say out loud, but would text?",
    ],
    dare: [
      "Send a voice note describing our next night together in detail.", "Let me pick your outfit for our next date.", "Send a vault photo that will make me blush 🔒.",
      "Plan a surprise date and tell me only the dress code.", "Write me a love letter and seal it in the app.", "Do your best seductive dance on video.",
      "Text me something you've never said before.", "Set a spicy reminder for our next date and don't tell me what it says.", "Send me a kiss on video.",
      "Tell me three things you want tonight.",
    ],
  },
};

/** Which decks are open at which level: new ones every 5 cards you play. */
const UNLOCK: Record<Deck, number> = { sweet: 1, funny: 2, spicy: 3, wild: 5 };
const LABEL: Record<Deck, string> = { sweet: "💗 Sweet", funny: "😂 Funny", spicy: "🔥 Spicy", wild: "😈 Wild" };

export function TruthOrDare({ partnerName }: { partnerName: string }) {
  const { progress, tick, toNext } = usePlayLevel("truthordare");
  const [deck, setDeck] = useState<Deck>("sweet");
  const [card, setCard] = useState<{ type: "truth" | "dare"; text: string } | null>(null);
  const [sent, setSent] = useState(false);
  const [levelUp, setLevelUp] = useState(false);
  const level = progress?.level ?? 1;

  function draw(type: "truth" | "dare") {
    haptics.tap();
    const pool = DECK[deck][type];
    let text = pool[Math.floor(Math.random() * pool.length)]!;
    if (pool.length > 1) while (text === card?.text) text = pool[Math.floor(Math.random() * pool.length)]!;
    setCard({ type, text });
    setSent(false);
    void tick().then((up) => { if (up) { setLevelUp(true); confetti(); } });
  }

  return (
    <section className="flex flex-col items-center gap-5">
      <p className="text-body-sm text-ink-muted">Level {level}{toNext ? ` · ${toNext} more card${toNext === 1 ? "" : "s"} to level ${level + 1}` : ""}</p>
      {levelUp && <p className="ll-rise rounded-full bg-amber-100 px-4 py-1.5 text-label-lg text-amber-800">🎉 Level up! New cards may be unlocked</p>}
      <div className="flex flex-wrap justify-center gap-2">
        {(Object.keys(DECK) as Deck[]).map((k) => {
          const locked = level < UNLOCK[k];
          return (
            <button key={k} type="button" disabled={locked} onClick={() => setDeck(k)} className={"az-emoji flex items-center gap-1 rounded-full px-4 py-2 text-label-lg " + (deck === k ? "bg-accent text-on-accent" : locked ? "bg-surface-high text-ink-muted" : "bg-surface text-ink-secondary shadow-sm")}>
              {locked && <Lock size={12} />}{LABEL[k]}{locked ? ` · Lv ${UNLOCK[k]}` : ""}
            </button>
          );
        })}
      </div>
      <div className={"ll-rise flex min-h-56 w-full flex-col items-center justify-center gap-3 rounded-3xl p-8 text-center shadow-lg " + (card?.type === "dare" ? "bg-gradient-to-br from-flame-500 to-flame-400 text-white" : "bg-surface text-ink")} key={card?.text ?? "empty"}>
        {card ? (
          <>
            <span className="text-label-md uppercase opacity-70">{card.type}</span>
            <p className="font-display text-headline-md">{card.text}</p>
          </>
        ) : (
          <p className="text-body-lg text-ink-secondary">Pick truth or dare, then send it to {partnerName} 😉</p>
        )}
      </div>
      {card && (
        <Button
          variant="secondary"
          className="w-full"
          disabled={sent}
          onClick={async () => {
            await sendToChat(`${card.type === "truth" ? "🤔 Truth" : "🔥 Dare"} for you: ${card.text}`).catch(() => {});
            setSent(true);
          }}
        >
          <Send size={17} /> {sent ? `Sent to ${partnerName} in chat` : `Send to ${partnerName}`}
        </Button>
      )}
      <div className="flex w-full gap-3">
        <Button variant="secondary" className="flex-1" onClick={() => draw("truth")}>Truth</Button>
        <Button className="flex-1" onClick={() => draw("dare")}>Dare</Button>
      </div>
    </section>
  );
}
