"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { confetti } from "@/lib/confetti";
import type { GameDto, KnowMeState } from "@/lib/games";
import { KNOW_ME_BY_ID, knowMeVerdict } from "@/lib/knowme";
import { haptics } from "@/motion/haptics";
import { knowMeCount } from "@/lib/games";
import { usePlayLevel } from "@/lib/game-client";

type People = { me: { id: string; name: string }; partner: { id: string; name: string } };

/**
 * How Well Do You Know Me, played across two phones: one of you answers about
 * yourself, the other guesses, and the reveal shows both side by side.
 */
export function KnowMe({ me, partner }: People) {
  const [game, setGame] = useState<GameDto | null>(null);
  const [last, setLast] = useState<GameDto | null>(null);
  const [picks, setPicks] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const { progress, reload } = usePlayLevel("knowme");
  const level = progress?.level ?? 1;

  const load = useCallback(async () => {
    const res = await api<{ open: GameDto | null; recent: GameDto[] }>("/games?kind=knowme").catch(() => null);
    if (!res) return;
    setGame(res.open);
    setLast(res.recent[0] ?? null);
  }, []);

  useEffect(() => {
    void load();
    const t = window.setInterval(load, 4000);
    return () => window.clearInterval(t);
  }, [load]);

  async function start() {
    setBusy(true);
    const res = await api<{ game: GameDto }>("/games", { method: "POST", json: { kind: "knowme" } }).catch(() => null);
    setPicks([]);
    if (res) setGame(res.game);
    setBusy(false);
  }

  async function submit(field: "answers" | "guesses", values: number[]) {
    if (!game) return;
    setBusy(true);
    const res = await api<{ game: GameDto }>(`/games/${game.id}`, { method: "POST", json: { [field]: values } }).catch(() => null);
    setPicks([]);
    setBusy(false);
    if (res?.game.status === "done") {
      void reload();
      setGame(null);
      setLast(res.game);
      const s = res.game.state as KnowMeState;
      if (s.guesses!.filter((g, i) => g === s.answers![i]).length >= s.questionIds.length * 0.75) confetti();
    } else if (res) setGame(res.game);
  }

  const nameOf = (id: string) => (id === me.id ? "you" : partner.name);
  const s = game?.state as KnowMeState | undefined;

  // ── Picking answers (yours, or your guesses about them) ──
  if (s && ((s.subjectId === me.id && !s.answers) || (s.subjectId !== me.id && s.answers && !s.guesses))) {
    const guessing = s.subjectId !== me.id;
    const i = picks.length;
    const q = KNOW_ME_BY_ID.get(s.questionIds[i]!)!;
    return (
      <section className="flex flex-col gap-5">
        <div className="flex items-center justify-between text-label-lg text-ink-secondary">
          <span>{guessing ? `Guess ${partner.name}'s answer` : "Answer about yourself"}</span>
          <span>{i + 1} / {s.questionIds.length}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-high">
          <div className="h-full bg-accent transition-[width]" style={{ width: `${(i / s.questionIds.length) * 100}%` }} />
        </div>
        <h2 className="font-display text-headline-md text-ink">{q.prompt}</h2>
        <div className="grid gap-2.5">
          {q.options.map((opt, idx) => (
            <button
              key={opt}
              type="button"
              disabled={busy}
              onClick={() => {
                haptics.tap();
                const next = [...picks, idx];
                if (next.length === s.questionIds.length) void submit(guessing ? "guesses" : "answers", next);
                else setPicks(next);
              }}
              className="rounded-2xl bg-surface px-5 py-4 text-left text-body-lg text-ink shadow-sm transition-transform active:scale-[0.98]"
            >
              {opt}
            </button>
          ))}
        </div>
        {i > 0 && <button type="button" onClick={() => setPicks(picks.slice(0, -1))} className="text-label-lg text-ink-muted">← Back</button>}
      </section>
    );
  }

  // ── Waiting on the other one ──
  if (s) {
    const waitingFor = s.subjectId === me.id ? `${partner.name} to guess your answers` : `${partner.name} to answer about themselves`;
    return (
      <section className="flex flex-col items-center gap-4 rounded-3xl bg-surface p-8 text-center shadow-sm">
        <span className="az-emoji text-5xl">⏳</span>
        <p className="text-body-lg text-ink">Waiting for {waitingFor}...</p>
        <p className="text-body-sm text-ink-muted">They&apos;ve been sent a notification.</p>
      </section>
    );
  }

  // ── The reveal of the last finished round, and a new start ──
  const ls = last?.state as KnowMeState | undefined;
  const score = ls?.guesses && ls.answers ? ls.guesses.filter((g, i) => g === ls.answers![i]).length : 0;
  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-3 rounded-3xl bg-gradient-to-tr from-flame-500 to-flame-400 p-6 text-center text-white shadow-md">
        <span className="az-emoji text-5xl">🤔💞</span>
        <p className="font-display text-title-md">Level {level}</p>
        <p className="text-body-md opacity-90">Answer {knowMeCount(level)} questions about yourself. {partner.name} guesses. 60% right levels you both up, and rounds get longer.</p>
        <Button variant="quiet" loading={busy} onClick={() => void start()}>Start a round about me</Button>
      </div>
      {ls?.guesses && ls.answers && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col items-center gap-1 text-center">
            <p className="text-label-md uppercase text-ink-muted">Last round</p>
            <p className="font-display text-headline-lg text-ink">
              {nameOf(ls.subjectId === me.id ? partner.id : me.id) === "you" ? "You" : partner.name} scored {score}/{ls.questionIds.length}
            </p>
            <p className="text-body-md text-ink-secondary">{knowMeVerdict(score, ls.questionIds.length)}</p>
          </div>
          {ls.questionIds.map((id, i) => {
            const q = KNOW_ME_BY_ID.get(id);
            if (!q) return null;
            const right = ls.guesses![i] === ls.answers![i];
            return (
              <div key={id} className="flex flex-col gap-1.5 rounded-2xl bg-surface p-4 shadow-sm">
                <p className="text-label-lg text-ink-secondary">{q.prompt}</p>
                <p className="flex items-center gap-2 text-body-md text-ink">
                  <span className={"grid size-5 place-items-center rounded-full text-white " + (right ? "bg-success" : "bg-error")}>{right ? <Check size={13} /> : <X size={13} />}</span>
                  {q.options[ls.answers![i]!]}
                </p>
                {!right && <p className="pl-7 text-body-sm text-ink-muted">Guessed: {q.options[ls.guesses![i]!]}</p>}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
