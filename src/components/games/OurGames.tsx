"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Dices, Lock, RotateCcw, Send } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { confetti } from "@/lib/confetti";
import { sendCard, usePlayLevel } from "@/lib/game-client";
import type { CardOpts } from "@/lib/card-image";
import type { ChatSource } from "@/lib/chat-source";
import { THIS_OR_THAT_TIERS, type GameDto, type ThisOrThatState } from "@/lib/games";
import { haptics } from "@/motion/haptics";

type People = { me: { id: string; name: string }; partner: { id: string; name: string } };

function SendButton({ source, card, caption, partnerName }: { source: ChatSource; card: CardOpts; caption: string; partnerName: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const [sentText, setSentText] = useState<string | null>(null);
  const done = sentText === card.text && state === "sent";
  return (
    <Button
      variant="secondary"
      className="w-full"
      disabled={done || state === "sending"}
      onClick={async () => {
        setState("sending");
        try {
          await sendCard(source, card, caption);
          setSentText(card.text);
          setState("sent");
        } catch {
          setState("failed");
        }
      }}
    >
      <Send size={17} /> {state === "sending" ? "Sending the card..." : done ? `Card sent to ${partnerName} 💌` : state === "failed" ? "Didn't send. Try again" : `Send card to ${partnerName}`}
    </Button>
  );
}

// ─── This or That: how alike are you? New packs unlock every 3 rounds ────────

export function ThisOrThat({ me, partner }: People) {
  const [game, setGame] = useState<GameDto | null>(null);
  const [picks, setPicks] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const { progress, reload } = usePlayLevel("thisorthat");
  const level = progress?.level ?? 1;
  const tier = Math.min(4, 1 + Math.floor((level - 1) / 3));

  const load = useCallback(async () => {
    const res = await api<{ open: GameDto | null; recent: GameDto[] }>("/games?kind=thisorthat").catch(() => null);
    if (res) setGame(res.open ?? res.recent[0] ?? null);
  }, []);
  useEffect(() => {
    void load();
    const t = window.setInterval(load, 4000);
    return () => window.clearInterval(t);
  }, [load]);

  const s = game?.state as (ThisOrThatState & { level?: number }) | undefined;
  const mine = s?.picks[me.id];
  const theirs = s?.picks[partner.id];
  useEffect(() => { if (game?.status === "done") void reload(); }, [game?.status, reload]);

  async function start() {
    setBusy(true);
    const res = await api<{ game: GameDto }>("/games", { method: "POST", json: { kind: "thisorthat" } }).catch(() => null);
    setPicks([]);
    if (res) setGame(res.game);
    setBusy(false);
  }

  async function finish(all: number[]) {
    if (!game) return;
    setBusy(true);
    const res = await api<{ game: GameDto }>(`/games/${game.id}`, { method: "POST", json: { picks: all } }).catch(() => null);
    setBusy(false);
    setPicks([]);
    if (res) {
      setGame(res.game);
      const st = res.game.state as ThisOrThatState;
      const other = st.picks[partner.id];
      if (other && all.filter((p, i) => p === other[i]).length >= 8) confetti();
    }
  }

  const levelLine = (
    <div className="flex w-full flex-col gap-1.5 rounded-2xl bg-surface px-4 py-3 shadow-sm">
      <span className="font-display text-title-md text-ink">Level {level}</span>
      <span className="flex flex-wrap gap-1.5">
        {THIS_OR_THAT_TIERS.map((t, i) => (
          <span key={t} className={"az-emoji flex items-center gap-1 rounded-full px-2.5 py-0.5 text-label-sm " + (i < tier ? "bg-accent-tint text-accent" : "bg-surface-high text-ink-muted")}>
            {i >= tier && <Lock size={10} />}{t}{i >= tier ? ` · Lv ${i * 3 + 1}` : ""}
          </span>
        ))}
      </span>
    </div>
  );

  // Answering
  if (s && game?.status === "open" && !mine) {
    const i = picks.length;
    const [a, b] = s.pairs[i]!;
    return (
      <section className="flex flex-col items-center gap-6">
        <p className="text-label-lg text-ink-secondary">{i + 1} / {s.pairs.length}{theirs ? ` · ${partner.name} already answered` : ""}</p>
        <div className="grid w-full gap-3">
          {[a, b].map((opt, idx) => (
            <button
              key={opt}
              type="button"
              disabled={busy}
              onClick={() => {
                haptics.tap();
                const next = [...picks, idx];
                if (next.length === s.pairs.length) void finish(next);
                else setPicks(next);
              }}
              className={"rounded-3xl px-6 py-8 text-center font-display text-headline-md shadow-md transition-transform active:scale-95 " + (idx === 0 ? "bg-gradient-to-br from-flame-500 to-flame-400 text-white" : "bg-gradient-to-br from-nebula-500 to-nebula-400 text-white")}
            >
              {opt}
            </button>
          ))}
        </div>
        <p className="text-body-sm text-ink-muted">Go with your gut ⚡</p>
      </section>
    );
  }

  // Waiting, or the result
  const both = mine && theirs;
  const same = both ? mine.filter((p, i) => p === theirs[i]).length : 0;
  return (
    <section className="flex flex-col items-center gap-5">
      {levelLine}
      {s && mine && !theirs && game?.status === "open" && (
        <div className="flex flex-col items-center gap-2 rounded-3xl bg-surface p-8 text-center shadow-sm">
          <span className="az-emoji text-5xl">⏳</span>
          <p className="text-body-lg text-ink">Waiting for {partner.name} to answer...</p>
        </div>
      )}
      {s && both && (
        <>
          <div className="flex flex-col items-center gap-1 text-center">
            <p className="font-display text-display-lg text-accent">{same * 10}%</p>
            <p className="text-body-md text-ink-secondary">{same >= 8 ? "Basically the same person 😍" : same >= 5 ? "Perfectly balanced 💞" : "Opposites attract 😂"}</p>
          </div>
          <div className="flex w-full flex-col gap-2">
            {s.pairs.map(([a, b], i) => {
              const match = mine[i] === theirs[i];
              return (
                <div key={i} className={"flex items-center justify-between rounded-2xl px-4 py-3 text-body-md " + (match ? "bg-success/10" : "bg-surface")}>
                  <span>You: <b>{mine[i] === 0 ? a : b}</b></span>
                  <span className="az-emoji">{match ? "💞" : "↔️"}</span>
                  <span>{partner.name}: <b>{theirs[i] === 0 ? a : b}</b></span>
                </div>
              );
            })}
          </div>
        </>
      )}
      {(!s || game?.status === "done") && (
        <Button loading={busy} onClick={() => void start()}><RotateCcw size={18} /> {s ? "Next round" : "Start This or That"}</Button>
      )}
    </section>
  );
}

// ─── Love Wheel: spin for a date idea or a love challenge ────────────────────

const PACKS = [
  {
    name: "💗 Classic",
    unlock: 1,
    items: [
      { e: "🍝", t: "Cook a new recipe together" }, { e: "💌", t: "Write each other a letter tonight" },
      { e: "🎬", t: "Movie night: loser of rock-paper-scissors picks" }, { e: "💃", t: "Slow dance to our song" },
      { e: "📸", t: "Recreate our first photo together" }, { e: "🌅", t: "Watch the sunset together" },
      { e: "🎤", t: "Karaoke duet, no skipping" }, { e: "💆", t: "10-minute massage each" },
      { e: "🍦", t: "Ice-cream date, my treat" }, { e: "🗺️", t: "Plan our dream trip in detail" },
      { e: "📵", t: "One hour, no phones, just us" }, { e: "🎲", t: "Board game night, loser does dishes" },
    ],
  },
  {
    name: "🏞️ Adventure",
    unlock: 2,
    items: [
      { e: "🥾", t: "Find a new place to walk this weekend" }, { e: "🚌", t: "Ride somewhere we've never been" },
      { e: "🍜", t: "Try a cuisine neither of us has had" }, { e: "🏖️", t: "Beach day, phones in the bag" },
      { e: "🎨", t: "Paint each other, no talent required" }, { e: "🧺", t: "Surprise picnic, one brings food, one brings fun" },
      { e: "📚", t: "Bookshop date: pick a book for each other" }, { e: "🎳", t: "Bowling or arcade, loser pays" },
      { e: "🌌", t: "Stargazing night" }, { e: "🛶", t: "Book a boat or a lake day" },
      { e: "🧗", t: "Try something that scares us a little" }, { e: "🎟️", t: "Go to a live show or concert" },
    ],
  },
  {
    name: "🌹 Romance",
    unlock: 4,
    items: [
      { e: "🕯️", t: "Candlelit dinner at home" }, { e: "🛁", t: "Bubble bath for two" },
      { e: "🌹", t: "Surprise flowers, no reason needed" }, { e: "💋", t: "A 60-second kiss, timer on" },
      { e: "💌", t: "Read each other an old message out loud" }, { e: "👗", t: "Dress up for a date at home" },
      { e: "🍫", t: "Chocolate tasting, blindfolded" }, { e: "🎶", t: "Make a playlist for each other" },
      { e: "🌙", t: "Late-night drive, our songs only" }, { e: "🛏️", t: "Breakfast in bed tomorrow" },
      { e: "✨", t: "Tell each other 5 things you love" }, { e: "🔥", t: "Plan a spicy night in the vault 🔒" },
    ],
  },
];

export function LoveWheel({ partnerName, myName }: { partnerName: string; myName: string }) {
  const { progress, tick, toNext } = usePlayLevel("lovewheel");
  const level = progress?.level ?? 1;
  const [pack, setPack] = useState(0);
  const [angle, setAngle] = useState(0);
  const [result, setResult] = useState<number | null>(null);
  const spinning = useRef(false);
  const items = PACKS[pack]!.items;
  const slice = 360 / items.length;

  function spin() {
    if (spinning.current) return;
    spinning.current = true;
    setResult(null);
    haptics.tap();
    const pick = Math.floor(Math.random() * items.length);
    // Land the chosen slice under the pointer at the top.
    const target = angle - (angle % 360) + 360 * 5 + (360 - pick * slice - slice / 2);
    setAngle(target);
    window.setTimeout(() => {
      spinning.current = false;
      setResult(pick);
      haptics.successTick();
      void tick().then((up) => up && confetti());
    }, 3600);
  }

  const colors = ["var(--flame-400)", "var(--amber-400)", "var(--nebula-400)", "var(--flame-300)"];
  const gradient = items.map((_, i) => `${colors[i % colors.length]} ${i * slice}deg ${(i + 1) * slice}deg`).join(", ");

  return (
    <section className="flex flex-col items-center gap-5">
      <p className="text-body-sm text-ink-muted">Level {level}{toNext ? ` · ${toNext} more spin${toNext === 1 ? "" : "s"} to level ${level + 1}` : ""}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {PACKS.map((p, i) => {
          const locked = level < p.unlock;
          return (
            <button key={p.name} type="button" disabled={locked} onClick={() => { setPack(i); setResult(null); }} className={"az-emoji flex items-center gap-1 rounded-full px-3.5 py-2 text-label-lg " + (pack === i ? "bg-accent text-on-accent" : locked ? "bg-surface-high text-ink-muted" : "bg-surface text-ink-secondary shadow-sm")}>
              {locked && <Lock size={12} />}{p.name}{locked ? ` · Lv ${p.unlock}` : ""}
            </button>
          );
        })}
      </div>
      <div className="relative size-72">
        <span className="absolute -top-2 left-1/2 z-10 -translate-x-1/2 text-3xl drop-shadow">🔻</span>
        <div
          className="relative size-full rounded-full shadow-lg ring-8 ring-surface"
          style={{ background: `conic-gradient(${gradient})`, transform: `rotate(${angle}deg)`, transition: "transform 3.5s cubic-bezier(0.17, 0.67, 0.12, 0.99)" }}
        >
          {items.map((w, i) => (
            <span key={i} className="az-emoji absolute left-1/2 top-1/2 text-2xl" style={{ transform: `rotate(${i * slice + slice / 2}deg) translateY(-110px) translate(-50%, -50%)`, transformOrigin: "0 0" }}>
              {w.e}
            </span>
          ))}
        </div>
        <button type="button" onClick={spin} className="absolute left-1/2 top-1/2 grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-surface font-display text-title-md text-accent shadow-lg">
          SPIN
        </button>
      </div>
      <div className="flex min-h-20 w-full flex-col items-center gap-3 text-center">
        {result !== null && (
          <>
            <div className="ll-rise flex flex-col items-center gap-1">
              <span className="az-emoji text-4xl">{items[result]!.e}</span>
              <p className="font-display text-headline-sm text-ink">{items[result]!.t}</p>
            </div>
            <SendButton
              source="lovewheel"
              card={{ title: "LOVE WHEEL", tone: "nebula", text: `${items[result]!.e} ${items[result]!.t}`, deck: PACKS[pack]!.name, from: myName }}
              caption="🎡 The Love Wheel picked for us"
              partnerName={partnerName}
            />
          </>
        )}
      </div>
    </section>
  );
}

// ─── Love Dice: an action and a spot, then a "how" die from level 2 ──────────

const DICE = {
  sweet: { unlock: 1, actions: ["Kiss", "Hug", "Tickle", "Hold", "Compliment", "Massage"], spots: ["hands", "forehead", "cheek", "shoulders", "neck", "whole face"] },
  spicy: { unlock: 3, actions: ["Kiss", "Lick", "Nibble", "Massage", "Whisper to", "Caress"], spots: ["neck", "lips", "ear", "back", "collarbone", "anywhere you like"] },
  wild: { unlock: 5, actions: ["Kiss", "Undress", "Massage oil on", "Trace a finger over", "Blow softly on", "Worship"], spots: ["shoulders", "back", "thighs", "stomach", "neck", "your choice"] },
} as const;
const HOW = ["for 10 seconds", "for a whole minute", "very slowly", "with eyes closed", "while whispering", "until they laugh"];
type Mode = keyof typeof DICE;

export function LoveDice({ partnerName, myName }: { partnerName: string; myName: string }) {
  const { progress, tick, toNext } = usePlayLevel("lovedice");
  const level = progress?.level ?? 1;
  const [mode, setMode] = useState<Mode>("sweet");
  const [roll, setRoll] = useState<string[] | null>(null);
  const [rolling, setRolling] = useState(false);
  const withHow = level >= 2;

  function go() {
    setRolling(true);
    haptics.tap();
    let n = 0;
    const d = DICE[mode];
    const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;
    const t = window.setInterval(() => {
      setRoll([pick(d.actions), pick(d.spots), ...(withHow ? [pick(HOW)] : [])]);
      if (++n > 10) {
        window.clearInterval(t);
        setRolling(false);
        haptics.successTick();
        void tick().then((up) => up && confetti());
      }
    }, 90);
  }

  const sentence = roll ? `${roll[0]} their ${roll[1]}${roll[2] ? ` ${roll[2]}` : ""}` : "";

  return (
    <section className="flex flex-col items-center gap-5">
      <p className="text-body-sm text-ink-muted">
        Level {level}{toNext ? ` · ${toNext} more roll${toNext === 1 ? "" : "s"} to level ${level + 1}` : ""}{!withHow ? " · level 2 adds a third die" : ""}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {(Object.keys(DICE) as Mode[]).map((m) => {
          const locked = level < DICE[m].unlock;
          const label = m === "sweet" ? "💗 Sweet" : m === "spicy" ? "🔥 Spicy" : "😈 Wild";
          return (
            <button key={m} type="button" disabled={locked} onClick={() => setMode(m)} className={"az-emoji flex items-center gap-1 rounded-full px-4 py-2 text-label-lg " + (mode === m ? "bg-accent text-on-accent" : locked ? "bg-surface-high text-ink-muted" : "bg-surface text-ink-secondary shadow-sm")}>
              {locked && <Lock size={12} />}{label}{locked ? ` · Lv ${DICE[m].unlock}` : ""}
            </button>
          );
        })}
      </div>
      <div className={"grid w-full gap-3 " + (withHow ? "grid-cols-3" : "grid-cols-2")}>
        {(roll ?? (withHow ? ["?", "?", "?"] : ["?", "?"])).map((face, i) => (
          <div key={i} className={"grid aspect-square place-items-center rounded-3xl p-2 text-center font-display shadow-lg " + (withHow ? "text-title-md" : "text-headline-md") + " " + (i === 0 ? "bg-gradient-to-br from-flame-500 to-flame-400 text-white" : i === 2 ? "bg-gradient-to-br from-nebula-500 to-nebula-400 text-white" : "bg-surface text-ink") + (rolling ? " ll-shake" : "")}>
            {face}
          </div>
        ))}
      </div>
      {roll && !rolling && (
        <>
          <p className="ll-rise text-center font-display text-headline-sm text-ink">{sentence} 😘</p>
          <SendButton
            source="lovedice"
            card={{ title: "LOVE DICE", tone: "flame", text: `${sentence} 😘`, deck: mode === "sweet" ? "💗 Sweet" : mode === "spicy" ? "🔥 Spicy" : "😈 Wild", from: myName }}
            caption="🎲 Love Dice for you"
            partnerName={partnerName}
          />
        </>
      )}
      <Button size="lg" onClick={go} disabled={rolling}><Dices size={20} /> Roll the dice</Button>
    </section>
  );
}
