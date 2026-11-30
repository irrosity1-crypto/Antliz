"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, Lock, Music, RotateCcw, Star, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { confetti } from "@/lib/confetti";
import { GEM_FACES, SIZE, adjacent, freshBoard, levelGoal, play, seedRandom, starsFor, type Board, type Pos } from "@/lib/gems";
import { ChallengeButton, DuelPanel, answerDuel, duelVerdict, newSeed, type ActiveDuel } from "@/components/games/Duel";
import { haptics } from "@/motion/haptics";
import { sfx, soundPrefs, startMusic, stopMusic } from "@/lib/sfx";

type Progress = { mine: { level: number; stars: Record<string, number> }; partner: { level: number } };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Love Gems: a level map, then the board. Progress lives on the server. */
type People = { me: { id: string; name: string }; partner: { id: string; name: string } };

export function LoveGems({ me, partner }: People) {
  const partnerName = partner.name;
  const [progress, setProgress] = useState<Progress | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const [duel, setDuel] = useState<ActiveDuel | null>(null);

  const load = useCallback(async () => {
    const res = await api<Progress>("/games/progress?kind=gems").catch(() => null);
    if (res) setProgress(res);
  }, []);
  useEffect(() => void load(), [load]);

  if (playing) {
    return (
      <Level
        key={`${playing}-${duel?.id ?? "solo"}`}
        level={playing}
        duel={duel}
        partnerName={partnerName}
        onExit={() => { setPlaying(null); setDuel(null); void load(); }}
        onNext={() => { setDuel(null); setPlaying(playing + 1); void load(); }}
      />
    );
  }
  if (!progress) return <p className="text-center text-ink-muted">Loading your levels...</p>;

  const top = progress.mine.level;
  const levels = Array.from({ length: top + 4 }, (_, i) => top + 3 - i); // newest at the top
  const totalStars = Object.values(progress.mine.stars).reduce((a, b) => a + b, 0);

  return (
    <section className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label="Your level" value={top} />
        <Stat label="Stars" value={`${totalStars} ★`} />
        <Stat label={`${partnerName}`} value={`Lv ${progress.partner.level}`} />
      </div>
      <DuelPanel game="gems" me={me} partner={partner} onPlay={(d) => { setDuel(d); setPlaying(d.level); }} />
      <Button size="lg" onClick={() => setPlaying(top)}>▶ Play level {top}</Button>
      <div className="flex flex-col items-center gap-3 py-2">
        {levels.map((lv, i) => {
          const locked = lv > top;
          const stars = progress.mine.stars[lv] ?? 0;
          return (
            <button
              key={lv}
              type="button"
              disabled={locked}
              onClick={() => setPlaying(lv)}
              style={{ transform: `translateX(${Math.sin(i * 1.1) * 70}px)` }}
              className={"relative flex size-16 flex-col items-center justify-center rounded-full font-display text-title-md shadow-md transition-transform active:scale-90 " + (locked ? "bg-surface-high text-ink-muted" : lv === top ? "bg-gradient-to-br from-flame-500 to-flame-400 text-white ring-4 ring-flame-200" : "bg-gradient-to-br from-amber-400 to-amber-300 text-amber-900")}
            >
              {locked ? <Lock size={18} /> : lv}
              {!locked && stars > 0 && (
                <span className="absolute -bottom-2 flex text-amber-500">
                  {[1, 2, 3].map((s) => <Star key={s} size={13} fill={s <= stars ? "currentColor" : "none"} />)}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex flex-col rounded-2xl bg-surface p-3 shadow-sm">
      <span className="truncate text-label-sm uppercase text-ink-muted">{label}</span>
      <span className="font-display text-headline-sm text-ink">{value}</span>
    </div>
  );
}

function Level({ level, duel, partnerName, onExit, onNext }: { level: number; duel: ActiveDuel | null; partnerName: string; onExit: () => void; onNext: () => void }) {
  const goal = levelGoal(level);
  // Seeded, so the same level can be replayed gem for gem by the other person.
  const [seed, setSeed] = useState(() => duel?.seed ?? newSeed());
  const [board, setBoard] = useState<Board>(() => {
    seedRandom(duel?.seed ?? seed);
    return freshBoard(goal.kinds);
  });
  useEffect(() => () => seedRandom(null), []);
  const [verdict, setVerdict] = useState<string | null>(null);
  const [sfxOn, setSfxOn] = useState(true);
  const [musicOn, setMusicOn] = useState(false);
  useEffect(() => {
    setSfxOn(soundPrefs.sfx);
    setMusicOn(soundPrefs.music);
    return () => stopMusic();
  }, []);
  const [moves, setMoves] = useState(goal.moves);
  const [score, setScore] = useState(0);
  const [collected, setCollected] = useState(0);
  const [selected, setSelected] = useState<Pos | null>(null);
  const [busy, setBusy] = useState(false);
  const [popup, setPopup] = useState<string | null>(null);
  const [result, setResult] = useState<"won" | "lost" | null>(null);
  const [stars, setStars] = useState(0);
  const boardRef = useRef(board);
  boardRef.current = board;
  const drag = useRef<{ p: Pos; x: number; y: number } | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [cell, setCell] = useState(40);

  useEffect(() => {
    const measure = () => setCell(Math.floor(Math.min((wrap.current?.clientWidth ?? 360) - 8, 440) / SIZE));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const goalMet = (s: number, c: number) => s >= goal.target && (!goal.collect || c >= goal.collect.count);

  async function finish(finalScore: number, finalCollected: number, movesLeft: number) {
    if (goalMet(finalScore, finalCollected)) {
      // Unused moves become bonus points: finishing early is rewarded.
      const bonus = movesLeft * 120;
      const total = finalScore + bonus;
      if (bonus) {
        sfx.bonus();
        setPopup(`+${bonus} bonus for ${movesLeft} moves left!`);
        setScore(total);
        await sleep(900);
      }
      const s = Math.max(1, starsFor(total, goal.target));
      setStars(s);
      setResult("won");
      stopMusic();
      sfx.win();
      for (let i = 0; i < s; i++) window.setTimeout(() => sfx.star(i), 900 + i * 300);
      confetti();
      haptics.ceremonyRipple();
      if (duel) {
        void answerDuel(duel.id, total);
        setVerdict(duelVerdict("gems", total, duel.target, partnerName));
      }
      await api("/games/progress", { method: "POST", json: { kind: "gems", level, stars: s } }).catch(() => {});
    } else if (movesLeft <= 0) {
      setResult("lost");
      stopMusic();
      sfx.lose();
      haptics.softThud();
      if (duel) {
        void answerDuel(duel.id, finalScore);
        setVerdict(duelVerdict("gems", finalScore, duel.target, partnerName));
      }
    }
  }

  async function attempt(a: Pos, z: Pos) {
    if (busy || result || !adjacent(a, z)) return;
    setSelected(null);
    const steps = play(boardRef.current, a, z, goal.kinds);
    startMusic();
    if (!steps.length) {
      sfx.invalid();
      haptics.softThud();
      setPopup("No match there");
      window.setTimeout(() => setPopup(null), 700);
      return;
    }
    setBusy(true);
    sfx.swap();
    haptics.tap();
    const left = moves - 1;
    setMoves(left);
    let s = score;
    let c = collected;
    for (const [i, step] of steps.entries()) {
      s += step.score;
      if (goal.collect) c += step.collected[goal.collect.t]!;
      setBoard(step.board);
      setScore(s);
      setCollected(c);
      if (step.score) sfx.pop(i);
      if (step.cleared >= 14) sfx.sparkle();
      else if (step.cleared >= 8) sfx.zap();
      window.setTimeout(() => sfx.drop(), 180);
      if (i >= 1 && step.score) {
        setPopup(i >= 3 ? "Unstoppable! 💥" : i === 2 ? "Sweet! 💗" : "Combo! ✨");
        haptics.successTick();
      } else if (step.cleared >= 8) setPopup("Boom! 💥");
      await sleep(320);
    }
    window.setTimeout(() => setPopup(null), 600);
    setBusy(false);
    if (goalMet(s, c) || left <= 0) await finish(s, c, left);
  }

  function down(p: Pos, e: React.PointerEvent) {
    drag.current = { p, x: e.clientX, y: e.clientY };
  }
  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < cell * 0.4) return;
    const z: Pos = Math.abs(dx) > Math.abs(dy) ? [d.p[0], d.p[1] + Math.sign(dx)] : [d.p[0] + Math.sign(dy), d.p[1]];
    drag.current = null;
    if (z[0] >= 0 && z[0] < SIZE && z[1] >= 0 && z[1] < SIZE) void attempt(d.p, z);
  }
  function up(p: Pos) {
    if (!drag.current) return;
    drag.current = null;
    if (selected && adjacent(selected, p)) void attempt(selected, p);
    else setSelected(selected && selected[0] === p[0] && selected[1] === p[1] ? null : p);
  }

  const progress = Math.min(1, score / goal.target);

  return (
    <section className="flex flex-col gap-3" ref={wrap}>
      <div className="flex items-center justify-between">
        <button type="button" onClick={onExit} className="flex items-center gap-1 text-label-lg text-ink-secondary"><ChevronLeft size={18} /> Levels</button>
        <span className="font-display text-title-md text-ink">Level {level}</span>
        <span className="flex items-center gap-1.5">
          <button type="button" aria-label={sfxOn ? "Mute sounds" : "Sounds on"} onClick={() => { const v = !sfxOn; soundPrefs.sfx = v; setSfxOn(v); if (v) sfx.pop(2); }} className="grid size-9 place-items-center rounded-full bg-surface text-ink-secondary shadow-sm">
            {sfxOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
          <button type="button" aria-label={musicOn ? "Music off" : "Music on"} onClick={() => { const v = !musicOn; soundPrefs.music = v; setMusicOn(v); if (v) startMusic(); }} className={"grid size-9 place-items-center rounded-full shadow-sm " + (musicOn ? "bg-accent text-on-accent" : "bg-surface text-ink-muted")}>
            <Music size={16} />
          </button>
          <span className="rounded-full bg-accent px-3 py-1 font-display text-title-md text-on-accent">{moves} moves</span>
        </span>
      </div>

      <div className="flex flex-col gap-1.5 rounded-2xl bg-surface p-3 shadow-sm">
        <div className="flex items-center justify-between text-body-sm">
          <span className="font-semibold text-ink">{score.toLocaleString()} / {goal.target.toLocaleString()}</span>
          {goal.collect && (
            <span className="az-emoji flex items-center gap-1 text-ink-secondary">
              {GEM_FACES[goal.collect.t]} {Math.min(collected, goal.collect.count)}/{goal.collect.count}
            </span>
          )}
        </div>
        <div className="relative h-2.5 overflow-hidden rounded-full bg-surface-high">
          <div className="h-full rounded-full bg-gradient-to-r from-flame-500 to-amber-400 transition-[width] duration-300" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>

      <div className="relative mx-auto touch-none select-none rounded-3xl bg-nebula-800 p-1 shadow-lg" style={{ width: cell * SIZE + 8, height: cell * SIZE + 8 }} onPointerMove={move}>
        {board.map((row, r) =>
          row.map((g, c) =>
            g ? (
              <div
                key={g.id}
                onPointerDown={(e) => down([r, c], e)}
                onPointerUp={() => up([r, c])}
                className={"az-emoji az-gem absolute grid place-items-center rounded-xl " + (selected && selected[0] === r && selected[1] === c ? "bg-white/30 ring-2 ring-white" : "")}
                style={{ width: cell, height: cell, top: 4 + r * cell, left: 4 + c * cell, fontSize: cell * 0.68, transition: "top 260ms cubic-bezier(0.2,0.8,0.3,1.2), left 200ms ease" }}
              >
                {g.sp === "rb" ? "🌈" : GEM_FACES[g.t]}
                {(g.sp === "h" || g.sp === "v") && (
                  <span className={"pointer-events-none absolute rounded-full bg-white/80 shadow " + (g.sp === "h" ? "h-1 w-4/5" : "h-4/5 w-1")} />
                )}
              </div>
            ) : null,
          ),
        )}
        {popup && <div className="ll-rise pointer-events-none absolute inset-x-0 top-1/3 text-center font-display text-headline-lg text-white drop-shadow-lg">{popup}</div>}
      </div>
      <p className="text-center text-body-sm text-ink-muted">Swipe or tap two gems to swap. Match 4 for a striped gem, 5 for a 🌈.</p>

      {result && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-[var(--ll-overlay)] p-6 backdrop-blur-sm">
          <div className="ll-rise flex w-full max-w-sm flex-col items-center gap-4 rounded-3xl bg-surface p-7 text-center shadow-lg">
            <span className="az-emoji text-6xl">{result === "won" ? "🏆" : "💔"}</span>
            <h2 className="font-display text-headline-lg text-ink">{result === "won" ? `Level ${level} complete!` : "So close!"}</h2>
            {result === "won" && (
              <span className="flex gap-1 text-amber-500">
                {[1, 2, 3].map((s) => <Star key={s} size={34} fill={s <= stars ? "currentColor" : "none"} />)}
              </span>
            )}
            <p className="text-body-md text-ink-secondary">Score {score.toLocaleString()}{result === "lost" ? ` · needed ${goal.target.toLocaleString()}` : ""}</p>
            {verdict && <p className="font-display text-headline-sm text-accent">⚔️ {verdict}</p>}
            {result === "won" && !duel && <ChallengeButton game="gems" level={level} seed={seed} score={score} partnerName={partnerName} />}
            <div className="flex w-full gap-2">
              <Button variant="quiet" className="flex-1" onClick={onExit}>Levels</Button>
              {result === "won" ? (
                <Button className="flex-1" onClick={onNext}>Next level ▶</Button>
              ) : duel ? null : (
                <Button className="flex-1" onClick={() => { const n = newSeed(); setSeed(n); seedRandom(n); setBoard(freshBoard(goal.kinds)); setMoves(goal.moves); setScore(0); setCollected(0); setResult(null); }}>
                  <RotateCcw size={16} /> Retry
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
