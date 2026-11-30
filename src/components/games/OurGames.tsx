"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Dices, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { confetti } from "@/lib/confetti";
import type { GameDto, ThisOrThatState } from "@/lib/games";
import { haptics } from "@/motion/haptics";

type People = { me: { id: string; name: string }; partner: { id: string; name: string } };

// ─── This or That: how alike are you? ────────────────────────────────────────

export function ThisOrThat({ me, partner }: People) {
  const [game, setGame] = useState<GameDto | null>(null);
  const [picks, setPicks] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await api<{ open: GameDto | null; recent: GameDto[] }>("/games?kind=thisorthat").catch(() => null);
    if (res) setGame(res.open ?? res.recent[0] ?? null);
  }, []);
  useEffect(() => {
    void load();
    const t = window.setInterval(load, 4000);
    return () => window.clearInterval(t);
  }, [load]);

  const s = game?.state as ThisOrThatState | undefined;
  const mine = s?.picks[me.id];
  const theirs = s?.picks[partner.id];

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
        <Button loading={busy} onClick={() => void start()}><RotateCcw size={18} /> {s ? "Play again" : "Start This or That"}</Button>
      )}
    </section>
  );
}

// ─── Love Wheel: spin for a date idea or a love challenge ────────────────────

const WHEEL = [
  { e: "🍝", t: "Cook a new recipe together" }, { e: "💌", t: "Write each other a letter tonight" },
  { e: "🎬", t: "Movie night: loser of rock-paper-scissors picks" }, { e: "💃", t: "Slow dance to our song" },
  { e: "📸", t: "Recreate our first photo together" }, { e: "🌅", t: "Watch the sunset together" },
  { e: "🎤", t: "Karaoke duet, no skipping" }, { e: "💆", t: "10-minute massage each" },
  { e: "🍦", t: "Ice-cream date, my treat" }, { e: "🗺️", t: "Plan our dream trip in detail" },
  { e: "📵", t: "One hour, no phones, just us" }, { e: "🎲", t: "Board game night, loser does dishes" },
];

export function LoveWheel() {
  const [angle, setAngle] = useState(0);
  const [result, setResult] = useState<number | null>(null);
  const spinning = useRef(false);
  const slice = 360 / WHEEL.length;

  function spin() {
    if (spinning.current) return;
    spinning.current = true;
    setResult(null);
    haptics.tap();
    const pick = Math.floor(Math.random() * WHEEL.length);
    // Land the chosen slice under the pointer at the top.
    const target = angle - (angle % 360) + 360 * 5 + (360 - pick * slice - slice / 2);
    setAngle(target);
    window.setTimeout(() => {
      spinning.current = false;
      setResult(pick);
      haptics.successTick();
    }, 3600);
  }

  const colors = ["var(--flame-400)", "var(--amber-400)", "var(--nebula-400)", "var(--flame-300)"];
  const gradient = WHEEL.map((_, i) => `${colors[i % colors.length]} ${i * slice}deg ${(i + 1) * slice}deg`).join(", ");

  return (
    <section className="flex flex-col items-center gap-6">
      <div className="relative size-72">
        <span className="absolute -top-2 left-1/2 z-10 -translate-x-1/2 text-3xl drop-shadow">🔻</span>
        <div
          className="relative size-full rounded-full shadow-lg ring-8 ring-surface"
          style={{ background: `conic-gradient(${gradient})`, transform: `rotate(${angle}deg)`, transition: "transform 3.5s cubic-bezier(0.17, 0.67, 0.12, 0.99)" }}
        >
          {WHEEL.map((w, i) => (
            <span key={i} className="az-emoji absolute left-1/2 top-1/2 text-2xl" style={{ transform: `rotate(${i * slice + slice / 2}deg) translateY(-110px) translate(-50%, -50%)`, transformOrigin: "0 0" }}>
              {w.e}
            </span>
          ))}
        </div>
        <button type="button" onClick={spin} className="absolute left-1/2 top-1/2 grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-surface font-display text-title-md text-accent shadow-lg">
          SPIN
        </button>
      </div>
      <div className="min-h-20 text-center">
        {result !== null && (
          <div className="ll-rise flex flex-col items-center gap-1">
            <span className="az-emoji text-4xl">{WHEEL[result]!.e}</span>
            <p className="font-display text-headline-sm text-ink">{WHEEL[result]!.t}</p>
          </div>
        )}
      </div>
    </section>
  );
}

// ─── Love Dice: an action and a spot ─────────────────────────────────────────

const DICE = {
  sweet: { actions: ["Kiss", "Hug", "Tickle", "Hold", "Compliment", "Massage"], spots: ["hands", "forehead", "cheek", "shoulders", "neck", "whole face"] },
  spicy: { actions: ["Kiss", "Lick", "Nibble", "Massage", "Whisper to", "Caress"], spots: ["neck", "lips", "ear", "back", "collarbone", "anywhere you like"] },
};

export function LoveDice() {
  const [mode, setMode] = useState<keyof typeof DICE>("sweet");
  const [roll, setRoll] = useState<[string, string] | null>(null);
  const [rolling, setRolling] = useState(false);

  function go() {
    setRolling(true);
    haptics.tap();
    let n = 0;
    const d = DICE[mode];
    const t = window.setInterval(() => {
      setRoll([d.actions[Math.floor(Math.random() * 6)]!, d.spots[Math.floor(Math.random() * 6)]!]);
      if (++n > 10) {
        window.clearInterval(t);
        setRolling(false);
        haptics.successTick();
      }
    }, 90);
  }

  return (
    <section className="flex flex-col items-center gap-6">
      <div className="flex gap-2">
        {(["sweet", "spicy"] as const).map((m) => (
          <button key={m} type="button" onClick={() => setMode(m)} className={"az-emoji rounded-full px-4 py-2 text-label-lg " + (mode === m ? "bg-accent text-on-accent" : "bg-surface text-ink-secondary shadow-sm")}>
            {m === "sweet" ? "💗 Sweet" : "🔥 Spicy"}
          </button>
        ))}
      </div>
      <div className="grid w-full grid-cols-2 gap-3">
        {[roll?.[0] ?? "?", roll?.[1] ?? "?"].map((face, i) => (
          <div key={i} className={"grid aspect-square place-items-center rounded-3xl p-3 text-center font-display text-headline-md shadow-lg " + (i === 0 ? "bg-gradient-to-br from-flame-500 to-flame-400 text-white" : "bg-surface text-ink") + (rolling ? " ll-shake" : "")}>
            {face}
          </div>
        ))}
      </div>
      {roll && !rolling && <p className="ll-rise text-center font-display text-headline-sm text-ink">{roll[0]} their {roll[1]} 😘</p>}
      <Button size="lg" onClick={go} disabled={rolling}><Dices size={20} /> Roll the dice</Button>
    </section>
  );
}

