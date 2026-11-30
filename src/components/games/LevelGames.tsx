"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RotateCcw, Star } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { confetti } from "@/lib/confetti";
import { haptics } from "@/motion/haptics";
import { ChallengeButton, DuelPanel, answerDuel, duelVerdict, newSeed, type ActiveDuel } from "@/components/games/Duel";

type People = { me: { id: string; name: string }; partner: { id: string; name: string } };

type Progress = { mine: { level: number; stars: Record<string, number> }; partner: { level: number } };

function useProgress(kind: "memory" | "emojiquiz") {
  const [progress, setProgress] = useState<Progress | null>(null);
  const load = useCallback(async () => {
    const res = await api<Progress>(`/games/progress?kind=${kind}`).catch(() => null);
    if (res) setProgress(res);
  }, [kind]);
  useEffect(() => void load(), [load]);
  const record = useCallback(
    async (level: number, stars: number) => {
      await api("/games/progress", { method: "POST", json: { kind, level, stars } }).catch(() => {});
      await load();
    },
    [kind, load],
  );
  return { progress, record };
}

function LevelBar({ level, partnerName, partnerLevel, stars }: { level: number; partnerName: string; partnerLevel: number; stars: number }) {
  return (
    <div className="flex w-full items-center justify-between rounded-2xl bg-surface px-4 py-3 shadow-sm">
      <span className="font-display text-title-md text-ink">Level {level}</span>
      <span className="flex text-amber-500">{[1, 2, 3].map((s) => <Star key={s} size={15} fill={s <= stars ? "currentColor" : "none"} />)}</span>
      <span className="text-body-sm text-ink-muted">{partnerName}: Lv {partnerLevel}</span>
    </div>
  );
}

function shuffle<T>(list: T[], seed: number): T[] {
  // Deterministic per level, so a level is the same puzzle every time you retry it.
  const out = [...list];
  let s = seed * 9301 + 49297;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

// ─── Memory Match, levelled ──────────────────────────────────────────────────

const FACES = ["💗", "🌹", "🍫", "💍", "🥂", "🌙", "🦋", "🍓", "🎶", "🌻", "🏝️", "🧸", "🍩", "🎀", "🪐", "🍉"];

/** Level n: more pairs, a tighter move limit. Endless once the board is full. */
export function memoryLevel(n: number) {
  const pairs = Math.min(4 + Math.floor((n - 1) / 2), FACES.length);
  const slack = Math.max(2, Math.ceil(pairs * 1.6) - Math.floor(Math.max(0, n - 12) / 3));
  return { pairs, limit: pairs + slack, cols: pairs <= 8 ? 4 : pairs <= 12 ? 5 : 6 };
}

export function MemoryLevels({ me, partner }: People) {
  const partnerName = partner.name;
  const { progress, record } = useProgress("memory");
  const [level, setLevel] = useState<number | null>(null);
  const [duel, setDuel] = useState<ActiveDuel | null>(null);
  const [seed, setSeed] = useState(newSeed);
  const current = duel?.level ?? level ?? progress?.mine.level ?? 1;
  const cfg = memoryLevel(current);
  // The deal comes from the seed, so a duel lays out exactly the same cards.
  const deal = useCallback(() => {
    const sd = duel?.seed ?? seed;
    const faces = shuffle(FACES, sd).slice(0, cfg.pairs);
    return shuffle([...faces, ...faces], sd + 1).map((face, i) => ({ id: i, face }));
  }, [duel, seed, cfg.pairs]);
  const [verdict, setVerdict] = useState<string | null>(null);
  const [cards, setCards] = useState(deal);
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<Set<string>>(new Set());
  const [moves, setMoves] = useState(0);
  const [result, setResult] = useState<{ won: boolean; stars: number } | null>(null);

  const restart = useCallback(() => {
    setVerdict(null);
    setCards(deal());
    setOpen([]);
    setFound(new Set());
    setMoves(0);
    setResult(null);
  }, [deal]);
  useEffect(() => restart(), [current, restart]);
  const finishDuel = (score: number) => {
    if (!duel) return;
    void answerDuel(duel.id, score);
    setVerdict(duelVerdict("memory", score, duel.target, partnerName));
  };

  function flip(i: number) {
    if (result || open.length === 2 || open.includes(i) || found.has(cards[i]!.face)) return;
    haptics.tap();
    const next = [...open, i];
    setOpen(next);
    if (next.length < 2) return;
    const used = moves + 1;
    setMoves(used);
    const [a, b] = next as [number, number];
    if (cards[a]!.face === cards[b]!.face) {
      const f = new Set(found).add(cards[a]!.face);
      setFound(f);
      setOpen([]);
      haptics.successTick();
      if (f.size === cfg.pairs) {
        const stars = used <= cfg.pairs * 1.3 ? 3 : used <= cfg.pairs * 1.7 ? 2 : 1;
        setResult({ won: true, stars });
        confetti();
        void record(current, stars);
        finishDuel(used);
      }
    } else {
      window.setTimeout(() => setOpen([]), 750);
      if (used >= cfg.limit) window.setTimeout(() => { setResult({ won: false, stars: 0 }); finishDuel(used + 10); }, 800);
    }
  }

  if (!progress) return <p className="text-center text-ink-muted">Loading your levels...</p>;
  return (
    <section className="flex flex-col items-center gap-4">
      {!duel && <div className="w-full"><DuelPanel game="memory" me={me} partner={partner} onPlay={(d) => setDuel(d)} /></div>}
      {duel && <p className="w-full rounded-2xl bg-nebula-100 px-4 py-2 text-center text-body-sm text-nebula-700">⚔️ Duel: the same cards {partnerName} had. Beat {duel.target} moves!</p>}
      <LevelBar level={current} partnerName={partnerName} partnerLevel={progress.partner.level} stars={progress.mine.stars[current] ?? 0} />
      <p className="text-title-md text-ink">Moves {moves} / {cfg.limit}</p>
      <div className="grid w-full max-w-sm gap-2" style={{ gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))` }}>
        {cards.map((c, i) => {
          const shown = open.includes(i) || found.has(c.face);
          return (
            <button
              key={`${current}-${c.id}`}
              type="button"
              onClick={() => flip(i)}
              aria-label={shown ? c.face : "Hidden card"}
              className={"az-emoji grid aspect-square place-items-center rounded-2xl text-3xl shadow-sm transition-all duration-300 " + (shown ? "bg-surface" : "bg-gradient-to-br from-flame-500 to-flame-400 text-transparent") + (found.has(c.face) ? " opacity-60" : "")}
            >
              {shown ? c.face : "?"}
            </button>
          );
        })}
      </div>
      {result && (
        <div className="ll-rise flex w-full flex-col items-center gap-3 rounded-3xl bg-surface p-5 text-center shadow-md">
          <p className="font-display text-headline-sm text-ink">{result.won ? `Level ${current} done! 🎉` : "Out of moves 💔"}</p>
          {result.won && <span className="flex text-amber-500">{[1, 2, 3].map((s) => <Star key={s} size={26} fill={s <= result.stars ? "currentColor" : "none"} />)}</span>}
          {verdict && <p className="font-display text-title-md text-accent">⚔️ {verdict}</p>}
          {result.won && !duel && <ChallengeButton game="memory" level={current} seed={seed} score={moves} partnerName={partnerName} />}
          <div className="flex w-full gap-2">
            <Button variant="quiet" className="flex-1" onClick={() => { setDuel(null); setSeed(newSeed()); restart(); }}><RotateCcw size={16} /> {duel ? "Back to my levels" : "Replay"}</Button>
            {result.won && !duel && <Button className="flex-1" onClick={() => { setSeed(newSeed()); setLevel(current + 1); }}>Next level ▶</Button>}
          </div>
        </div>
      )}
      {current > 1 && !result && (
        <button type="button" onClick={() => setLevel(Math.max(1, current - 1))} className="text-label-lg text-ink-muted">← Replay an earlier level</button>
      )}
    </section>
  );
}

// ─── Emoji Quiz, levelled ────────────────────────────────────────────────────

type Puzzle = { e: string; a: string; wrong: [string, string, string]; cat: string };

const P = (cat: string, e: string, a: string, ...wrong: [string, string, string]): Puzzle => ({ cat, e, a, wrong });

const PUZZLES: Puzzle[] = [
  P("Movie", "🚢🧊💔", "Titanic", "Frozen", "Jaws", "Life of Pi"),
  P("Movie", "🦁👑🌅", "The Lion King", "Madagascar", "Jungle Book", "Tarzan"),
  P("Movie", "🕷️🧑🕸️", "Spider-Man", "Batman", "Ant-Man", "Venom"),
  P("Movie", "❄️👸⛄", "Frozen", "Cinderella", "Moana", "Tangled"),
  P("Movie", "🦖🏝️🚙", "Jurassic Park", "King Kong", "Godzilla", "Ice Age"),
  P("Movie", "🧙‍♂️💍🌋", "The Lord of the Rings", "Harry Potter", "The Hobbit", "Narnia"),
  P("Movie", "🐠🔍🌊", "Finding Nemo", "Shark Tale", "Aquaman", "Moana"),
  P("Movie", "⚡👓🧹", "Harry Potter", "Matilda", "The Witches", "Hocus Pocus"),
  P("Movie", "🐀👨‍🍳🇫🇷", "Ratatouille", "Chef", "Stuart Little", "Paddington"),
  P("Movie", "🖤🐆👑", "Black Panther", "Coming to America", "The Woman King", "Catwoman"),
  P("Movie", "👽📞🏠", "E.T.", "Men in Black", "Paul", "Avatar"),
  P("Movie", "🧞‍♂️🪔🐒", "Aladdin", "Sinbad", "Jumanji", "The Mummy"),
  P("Movie", "🏠🎈👴", "Up", "Coco", "Home Alone", "The Wizard of Oz"),
  P("Movie", "🤖❤️🌱", "WALL-E", "Big Hero 6", "I, Robot", "Robots"),
  P("Movie", "👗👠😈", "The Devil Wears Prada", "Cruella", "Mean Girls", "Pretty Woman"),
  P("Movie", "🦇🃏🌃", "The Dark Knight", "Joker", "Gotham", "Suicide Squad"),
  P("Movie", "👸🐸💋", "The Princess and the Frog", "Shrek", "Enchanted", "Brave"),
  P("Movie", "🏎️⚡🏁", "Cars", "Fast & Furious", "Turbo", "Speed"),
  P("Movie", "🐼🥋🍜", "Kung Fu Panda", "Mulan", "Karate Kid", "Ip Man"),
  P("Movie", "👨‍🚀🌽🌌", "Interstellar", "Gravity", "The Martian", "Apollo 13"),
  P("Movie", "🧜‍♀️🦀🎶", "The Little Mermaid", "Moana", "Aquaman", "Splash"),
  P("Movie", "🐟🦈😬", "Jaws", "Shark Tale", "The Meg", "Finding Dory"),
  P("Movie", "👻💀🎸🇲🇽", "Coco", "The Book of Life", "Encanto", "Corpse Bride"),
  P("Movie", "🧸🤠🚀", "Toy Story", "Cars", "Monsters, Inc.", "Up"),
  P("Movie", "🦍🏙️✈️", "King Kong", "Godzilla", "Rampage", "Planet of the Apes"),
  P("Movie", "💊🕶️💻", "The Matrix", "Inception", "Tron", "Ready Player One"),
  P("Movie", "🎩🍫🏭", "Charlie and the Chocolate Factory", "Wonka", "Matilda", "Hugo"),
  P("Movie", "🧛‍♂️🌙🐺", "Twilight", "Dracula", "Underworld", "Van Helsing"),
  P("Movie", "👰🔪🗡️", "Kill Bill", "Ready or Not", "Mr. & Mrs. Smith", "Gone Girl"),
  P("Movie", "🐻🍯🎈", "Winnie the Pooh", "Paddington", "Brother Bear", "Ted"),
  P("Song", "☔🙃☂️", "Umbrella", "Purple Rain", "Singing in the Rain", "Halo"),
  P("Song", "💃🌙🌃", "Dancing in the Moonlight", "Moonlight", "Dancing Queen", "Night Fever"),
  P("Song", "🔥🏢🌇", "Burning Down the House", "Firework", "Girl on Fire", "Light My Fire"),
  P("Song", "👶👶👶🎤", "Baby", "Oops!... I Did It Again", "Hello", "Toxic"),
  P("Song", "🍑🍑🍑", "Peaches", "Watermelon Sugar", "Strawberry Swing", "Cherry"),
  P("Song", "💍💍🙋‍♀️", "Single Ladies", "Halo", "Crazy in Love", "Irreplaceable"),
  P("Song", "🌈🦄✨", "Somewhere Over the Rainbow", "Rainbow", "Unicorn", "Starboy"),
  P("Song", "👋🌍🎶", "Hello", "We Are the World", "Wonderwall", "Heal the World"),
  P("Song", "😃👏🏽🏠", "Happy", "Shake It Off", "Uptown Funk", "Can't Stop the Feeling"),
  P("Song", "🔥🎆💥", "Firework", "Fire on Fire", "Boom Clap", "Dynamite"),
  P("Food", "🍚🍅🌶️🇬🇭", "Jollof rice", "Waakye", "Fried rice", "Paella"),
  P("Food", "🍕🇮🇹🧀", "Pizza", "Lasagne", "Calzone", "Risotto"),
  P("Food", "🍣🍚🐟", "Sushi", "Fried rice", "Fish and chips", "Ramen"),
  P("Food", "🍔🍟🥤", "Fast food", "Picnic", "Brunch", "Barbecue"),
  P("Food", "🥞🍯🧈", "Pancakes", "Waffles", "Crêpes", "Toast"),
  P("Food", "🌮🇲🇽🌶️", "Tacos", "Burritos", "Nachos", "Quesadillas"),
  P("Food", "🍜🥢🥚", "Ramen", "Pad thai", "Pho", "Udon"),
  P("Food", "🍦🍨🍧", "Ice cream", "Yoghurt", "Smoothie", "Milkshake"),
  P("Place", "🗼🥖🇫🇷", "Paris", "London", "Rome", "Brussels"),
  P("Place", "🗽🍎🚕", "New York", "Los Angeles", "Chicago", "Toronto"),
  P("Place", "🏜️🐫🔺", "Egypt", "Morocco", "Dubai", "Jordan"),
  P("Place", "🦘🏄‍♂️🌉", "Australia", "New Zealand", "Hawaii", "South Africa"),
  P("Place", "🍣🗻🌸", "Japan", "China", "Korea", "Thailand"),
  P("Place", "🌴🥁🍫🇬🇭", "Ghana", "Nigeria", "Jamaica", "Ivory Coast"),
  P("Place", "🎡☔💂", "London", "Dublin", "Edinburgh", "Amsterdam"),
  P("Place", "🏝️🐢🌊🏖️", "The Maldives", "Bali", "Seychelles", "Fiji"),
  P("Saying", "🐦🐦🪨", "Two birds, one stone", "Bird brain", "Early bird", "Free as a bird"),
  P("Saying", "🌧️🐱🐶", "Raining cats and dogs", "Cats and dogs", "Puppy love", "Rainy day"),
  P("Saying", "⏰💰", "Time is money", "Money talks", "Pay day", "Clock in"),
  P("Saying", "❤️👀1️⃣", "Love at first sight", "Eye candy", "One true love", "Blind date"),
];

const PER_LEVEL = 5;

export function EmojiLevels({ me, partner }: People) {
  const partnerName = partner.name;
  const { progress, record } = useProgress("emojiquiz");
  const [level, setLevel] = useState<number | null>(null);
  const [duel, setDuel] = useState<ActiveDuel | null>(null);
  const current = duel?.level ?? level ?? progress?.mine.level ?? 1;

  // Each level is 5 puzzles; after the bank runs out, levels remix it in a new order.
  const puzzles = useMemo(() => {
    const round = Math.floor(((current - 1) * PER_LEVEL) / PUZZLES.length);
    const order = round === 0 ? PUZZLES : shuffle(PUZZLES, round);
    const start = ((current - 1) * PER_LEVEL) % PUZZLES.length;
    return Array.from({ length: PER_LEVEL }, (_, i) => {
      const p = order[(start + i) % order.length]!;
      return { ...p, opts: shuffle([p.a, ...p.wrong], current * 31 + i) };
    });
  }, [current]);

  const [i, setI] = useState(0);
  const [right, setRight] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => { setI(0); setRight(0); setPicked(null); }, [current]);

  const done = i >= PER_LEVEL;
  const passed = right >= 4;
  const [verdict, setVerdict] = useState<string | null>(null);
  useEffect(() => {
    if (!done) return;
    if (passed) {
      confetti();
      void record(current, right === 5 ? 3 : 2);
    }
    if (duel) {
      void answerDuel(duel.id, right);
      setVerdict(duelVerdict("emojiquiz", right, duel.target, partnerName));
    }
  }, [done, passed, right, current, record, duel, partnerName]);

  if (!progress) return <p className="text-center text-ink-muted">Loading your levels...</p>;
  const q = puzzles[i];

  return (
    <section className="flex flex-col items-center gap-5">
      {!duel && <div className="w-full"><DuelPanel game="emojiquiz" me={me} partner={partner} onPlay={(d) => setDuel(d)} /></div>}
      {duel && <p className="w-full rounded-2xl bg-nebula-100 px-4 py-2 text-center text-body-sm text-nebula-700">⚔️ Duel: {partnerName} got {duel.target}/5 on this level. Beat it!</p>}
      <LevelBar level={current} partnerName={partnerName} partnerLevel={progress.partner.level} stars={progress.mine.stars[current] ?? 0} />
      {done ? (
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="az-emoji text-6xl">{passed ? (right === 5 ? "🏆" : "🎬") : "🍿"}</span>
          <p className="font-display text-headline-lg text-ink">{right} / {PER_LEVEL}</p>
          <p className="text-body-md text-ink-secondary">{passed ? "Level passed!" : "You need 4 right to pass. Try again!"}</p>
          {verdict && <p className="font-display text-title-md text-accent">⚔️ {verdict}</p>}
          {!duel && <ChallengeButton game="emojiquiz" level={current} seed={0} score={right} partnerName={partnerName} />}
          <div className="flex gap-2">
            <Button variant="quiet" onClick={() => { setDuel(null); setVerdict(null); setI(0); setRight(0); }}><RotateCcw size={16} /> {duel ? "Back to my levels" : "Retry"}</Button>
            {passed && !duel && <Button onClick={() => setLevel(current + 1)}>Next level ▶</Button>}
          </div>
        </div>
      ) : (
        <>
          <p className="text-label-lg text-ink-secondary">{q!.cat} · {i + 1} / {PER_LEVEL}</p>
          <p className="az-emoji text-6xl tracking-widest">{q!.e}</p>
          <div className="grid w-full grid-cols-2 gap-2.5">
            {q!.opts.map((opt) => {
              const state = picked ? (opt === q!.a ? "bg-success text-white" : opt === picked ? "bg-error text-white" : "bg-surface opacity-60") : "bg-surface";
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    if (picked) return;
                    setPicked(opt);
                    if (opt === q!.a) { setRight((r) => r + 1); haptics.successTick(); } else haptics.softThud();
                    window.setTimeout(() => { setPicked(null); setI((n) => n + 1); }, 850);
                  }}
                  className={"rounded-2xl px-3 py-4 text-body-md font-semibold shadow-sm transition-colors " + state}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </>
      )}
      {current > 1 && <button type="button" onClick={() => setLevel(current - 1)} className="text-label-lg text-ink-muted">← Earlier level</button>}
    </section>
  );
}
