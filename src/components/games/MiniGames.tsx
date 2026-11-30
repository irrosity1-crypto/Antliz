"use client";

import { useCallback, useEffect, useState } from "react";
import { Lock, RotateCcw, Send } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { confetti } from "@/lib/confetti";
import { sendCard, usePlayLevel } from "@/lib/game-client";
import { TTT_GAMES_PER_MODE, TTT_MODES, type GameDto, type TicTacToeState } from "@/lib/games";
import { wildDeck, type Who } from "@/lib/tod-wild";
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
      "What's the sexiest thing I've ever done without realising?",
      "Where on your body do you most want my lips tonight?",
      "What's your favourite position, and why?",
      "What's the best night we've ever had in bed?",
      "What's one thing I do in bed that drives you crazy?",
      "What do you think about when you touch yourself?",
      "What's a fantasy about me you've never said out loud?",
      "What turns you on faster: my words or my hands?",
      "What's the naughtiest text you've ever wanted to send me?",
      "Morning sex or late-night sex?",
      "What's something you want me to whisper in your ear?",
      "Which outfit would you love to take off me?",
      "What's your favourite part of foreplay?",
      "What sound do I make that turns you on the most?",
      "If you could have me anywhere right now, where?",
      "What's one thing you want me to do slower?",
      "What's one thing you want me to do harder?",
      "What's the most attractive thing about my body?",
      "Have you ever been turned on in public because of me? When?",
      "What's your biggest turn-on that you've never mentioned?",
      "Lights on or off, and what do you want to see?",
      "What's your favourite way for me to start things?",
      "How long do you want our next make-out session to last?",
      "What would you want our sex tape to be called?",
      "What do you want me to wear to bed this week?",
      "What's the first thing you'd do if I were next to you right now?", "What's your favourite memory of us alone?", "What's something about me that turns you on?",
      "What's a fantasy you've never told me?", "Where's the riskiest place you've wanted to kiss me?", "What outfit of mine do you love most?",
      "What's your favourite way for me to touch you?", "What's the most attractive thing I do without knowing?", "What do you think about when you miss me at night?",
      "What's one new thing you want to try together?",
    ],
    dare: [
      "Send me a voice note describing exactly how you'd undress me.",
      "Text me where you want to be kissed tonight, in order.",
      "Describe our next time together in three steamy sentences.",
      "Send a vault photo of your favourite part of yourself 🔒",
      "Whisper the dirtiest thing you can think of in a voice note.",
      "Tell me what you're wearing right now, in detail.",
      "Write a 5-line steamy story where we're the main characters.",
      "Send a vault selfie biting your lip 🔒",
      "Tell me one place you've never kissed me but want to.",
      "Record a voice note moaning my name. Just once.",
      "Set tonight's rule: I can only use my hands, or only my lips. You choose.",
      "Describe the outfit you want me in next time we're alone.",
      "Send me a vault photo in your sexiest underwear 🔒",
      "Tell me exactly what you'd do with 10 minutes alone with me.",
      "Rate my body from head to toe, out loud, in a voice note.",
      "Text me a filthy compliment.",
      "Tell me your favourite position and what you'd change about it.",
      "Plan our next steamy night and send me the plan.",
      "Send a voice note of you saying what you want me to do to you.",
      "Pick a spot on my body: it gets 60 seconds of kisses next time.",
      "Send me the flirtiest text you can write.", "Describe our perfect night together in three sentences.", "Send a voice note whispering something you want.",
      "Tell me exactly where you'd kiss me first.", "Send a photo in the outfit you know I love (in the vault 🔒).", "Plan a surprise for our next night together.",
      "Rate our last kiss and explain how to make it a 10.", "Tell me the moment you last thought about me like that.", "Write a three-line steamy story starring us.",
      "Send me a 'goodnight' I won't forget.",
    ],
  },
  wild: {
    truth: [
      "What's the wildest place you'd have sex with me?",
      "What's a kink you're curious about but nervous to try?",
      "Have you ever fantasised about us doing something risky? Tell me.",
      "What role-play would you want to try with me?",
      "Would you rather tie me up, or be tied up?",
      "What's one thing you'd want to try with a blindfold on?",
      "Toys: yes, no, or curious? Which ones?",
      "Have you ever wanted to film us? Be honest.",
      "What's the dirtiest dream you've had about me?",
      "What do you want me to say to you during sex?",
      "What's the longest you'd want to make me wait?",
      "What's one boundary you'd like to push, gently, with me?",
      "Would you ever want to do it somewhere we might get caught?",
      "What's your biggest secret turn-on?",
      "If tonight had no limits, describe the first five minutes.",
      "What's something you've seen in a movie that you want us to try?",
      "Rough or gentle tonight, and how rough?",
      "What's the most times in one night you'd want to go?",
      "What would you do if I sent you a naughty photo at work?",
      "What's the one word that instantly turns you on?",
      "What's the boldest thing you'd do for me?", "What's a secret you've kept the longest?", "What's one rule you'd break with me?",
      "What's the craziest place you'd travel with me tomorrow?", "What's something you've never admitted wanting?", "What's the wildest dream you've had about us?",
      "If we had one night with no limits, what would we do?", "What do you want me to do more of in bed?", "What's a fantasy location for us?",
      "What would you never say out loud, but would text?",
    ],
    dare: [
      "Send me your hottest vault photo right now 🔒",
      "Send a vault video teasing me for 10 seconds 🔒",
      "Describe, in detail, how you'd wake me up tomorrow.",
      "Choose a safe word for us and send it to me.",
      "Pick a kink you're curious about and tell me why.",
      "Voice note: describe our next night together from start to finish.",
      "Send me three vault photos: tease, closer, closest 🔒",
      "Plan a role-play for our next date and send me my character.",
      "Tell me one thing you want me to do to you, no holding back.",
      "Text me the exact moment you want me to start undressing you.",
      "Send a vault photo with something of mine you're wearing 🔒",
      "Write me a list: 3 things you want tonight, ranked.",
      "Describe the hottest memory we have, in a voice note.",
      "Send a vault video of a slow, seductive dance 🔒",
      "Give me one command I have to follow next time we're alone.",
      "Write a very naughty note and seal it as an open-when letter.",
      "Tell me where you'd want to try having me for the first time.",
      "Choose: tonight you're in charge, or I am. Then explain your rules.",
      "Send a voice note describing our next night together in detail.", "Let me pick your outfit for our next date.", "Send a vault photo that will make me blush 🔒.",
      "Plan a surprise date and tell me only the dress code.", "Write me a love letter and seal it in the app.", "Do your best seductive dance on video.",
      "Text me something you've never said before.", "Set a spicy reminder for our next date and don't tell me what it says.", "Send me a kiss on video.",
      "Tell me three things you want tonight.",
    ],
  },
};

const LABEL: Record<Deck, string> = { sweet: "💗 Sweet", funny: "😂 Funny", spicy: "🔥 Spicy", wild: "😈 Wild" };

// The older, softer "wild" cards now live in Spicy; Wild is the explicit deck.
function pool(deck: Deck, type: "truth" | "dare", to: Who): string[] {
  if (deck === "wild") return wildDeck(to)[type];
  if (deck === "spicy") return [...DECK.spicy[type], ...DECK.wild[type]];
  return DECK[deck][type];
}

/**
 * Draw without repeats: each deck is shuffled into a bag that's remembered on
 * this phone, and only reshuffled once every card has come up.
 */
function drawFrom(cards: string[], key: string): string {
  let bag: number[] = [];
  try { bag = JSON.parse(localStorage.getItem(key) ?? "[]") as number[]; } catch { /* fresh bag */ }
  bag = bag.filter((i) => i < cards.length);
  if (bag.length === 0) {
    bag = cards.map((_, i) => i);
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j]!, bag[i]!]; }
  }
  const next = bag.pop()!;
  try { localStorage.setItem(key, JSON.stringify(bag)); } catch { /* still works, just may repeat */ }
  return cards[next]!;
}

/** Every deck is open: pick the one that matches your mood tonight. */
export function TruthOrDare({ partnerName, myName }: { partnerName: string; myName: string }) {
  const [deck, setDeck] = useState<Deck>("sweet");
  const [card, setCard] = useState<{ type: "truth" | "dare"; text: string } | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  // Who the cards go to, so explicit dares match their body. Asked once.
  const [to, setTo] = useState<Who | null>(null);
  useEffect(() => {
    try { const v = localStorage.getItem("az-tod-to"); if (v === "her" || v === "him") setTo(v); } catch { /* ask */ }
  }, []);
  const pickTo = (w: Who) => { setTo(w); try { localStorage.setItem("az-tod-to", w); } catch { /* fine */ } };

  function draw(type: "truth" | "dare") {
    if (deck === "wild" && !to) return;
    haptics.tap();
    const who = to ?? "her";
    setCard({ type, text: drawFrom(pool(deck, type, who), `az-tod-bag:${deck}:${type}:${who}`) });
    setState("idle");
  }

  // The card goes into the chat as a picture, with a short caption so the
  // notification says what it is.
  async function send() {
    if (!card) return;
    setState("sending");
    try {
      await sendCard(
        "truthordare",
        { title: card.type === "truth" ? "TRUTH" : "DARE", tone: card.type === "dare" ? "flame" : "nebula", text: card.text, deck: LABEL[deck], from: myName },
        card.type === "truth" ? "🤔 Truth for you" : "🔥 Dare for you",
      );
      setState("sent");
      haptics.successTick();
    } catch {
      setState("failed");
    }
  }

  return (
    <section className="flex flex-col items-center gap-5">
      <div className="flex flex-wrap justify-center gap-2">
        {(Object.keys(DECK) as Deck[]).map((k) => (
          <button key={k} type="button" onClick={() => setDeck(k)} className={"az-emoji rounded-full px-4 py-2 text-label-lg " + (deck === k ? "bg-accent text-on-accent" : "bg-surface text-ink-secondary shadow-sm")}>
            {LABEL[k]}
          </button>
        ))}
      </div>
      {deck === "wild" && (
        <div className="flex w-full items-center justify-center gap-2 text-label-lg text-ink-secondary">
          <span>{partnerName} is</span>
          {(["her", "him"] as const).map((w) => (
            <button key={w} type="button" onClick={() => pickTo(w)} className={"az-emoji rounded-full px-3 py-1.5 " + (to === w ? "bg-accent text-on-accent" : "bg-surface shadow-sm")}>
              {w === "her" ? "👩 her" : "👨 him"}
            </button>
          ))}
        </div>
      )}
      <div className={"ll-rise flex min-h-56 w-full flex-col items-center justify-center gap-3 rounded-3xl p-8 text-center shadow-lg " + (card?.type === "dare" ? "bg-gradient-to-br from-flame-500 to-flame-400 text-white" : "bg-surface text-ink")} key={card?.text ?? "empty"}>
        {card ? (
          <>
            <span className="text-label-md uppercase opacity-70">{card.type}</span>
            <p className="font-display text-headline-md">{card.text}</p>
          </>
        ) : (
          <p className="text-body-lg text-ink-secondary">
            {deck === "wild" && !to ? `First tell me who ${partnerName} is, so the dares fit 😈` : `Pick a mood, draw truth or dare, then send it to ${partnerName} 😉`}
            {deck === "spicy" || deck === "wild" ? " Only what you're both comfortable with, and you can always skip." : ""}
          </p>
        )}
      </div>
      {card && (
        <Button variant="secondary" className="w-full" disabled={state === "sending" || state === "sent"} onClick={() => void send()}>
          <Send size={17} />
          {state === "sending" ? "Sending the card..." : state === "sent" ? `Card sent to ${partnerName} 💌` : state === "failed" ? "Didn't send. Try again" : `Send card to ${partnerName}`}
        </Button>
      )}
      <div className="flex w-full gap-3">
        <Button variant="secondary" className="flex-1" disabled={deck === "wild" && !to} onClick={() => draw("truth")}>Truth</Button>
        <Button className="flex-1" disabled={deck === "wild" && !to} onClick={() => draw("dare")}>Dare</Button>
      </div>
    </section>
  );
}
