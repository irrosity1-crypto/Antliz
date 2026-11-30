/**
 * Love Gems: an original match-3 engine. Pure functions over a board, so the
 * screen only has to animate the steps this returns.
 *
 * Rules: swap two neighbours to line up 3+ of a kind. 4 in a row leaves a
 * striped gem that clears its whole line when matched; 5 in a row leaves a
 * rainbow that, swapped with any gem, clears every gem of that kind. Clears
 * cascade: gems fall, new ones drop in, and further matches score more.
 */

export const SIZE = 8;
export const GEM_FACES = ["💗", "🍓", "🌸", "💎", "🍫", "⭐"] as const;

export type Special = "h" | "v" | "rb";
export type Gem = { id: number; t: number; sp?: Special };
export type Board = (Gem | null)[][];
export type Pos = [number, number];

let nextId = 1;

// A duel replays the same level for both of you, so the board and every gem
// that drops in come from a seeded generator (mulberry32) while one is set.
let generator: () => number = Math.random;
export function seedRandom(seed: number | null) {
  if (seed === null) {
    generator = Math.random;
    return;
  }
  let a = seed >>> 0;
  generator = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = (n: number) => Math.floor(generator() * n);
export const newGem = (kinds: number): Gem => ({ id: nextId++, t: rand(kinds) });
export const clone = (b: Board): Board => b.map((row) => row.slice());

// ─── Levels ──────────────────────────────────────────────────────────────────

export type LevelGoal = {
  level: number;
  kinds: number;
  moves: number;
  target: number;
  collect: { t: number; count: number } | null;
};

/**
 * Every level from 1 to forever, generated from its number. More gem kinds
 * means fewer chance matches, so difficulty rises through colours, then
 * through tighter move counts and higher targets.
 */
export function levelGoal(level: number): LevelGoal {
  const kinds = level < 4 ? 4 : level < 12 ? 5 : 6;
  const moves = Math.max(18, 28 - Math.floor(level / 6));
  // Points needed per move rises quickly, then levels off, so the game keeps
  // getting harder without ever becoming impossible. Every fifth level is a
  // breather. (Calibrated by simulating a random and a skilled player.)
  const pace = 40 + 260 * (1 - Math.exp(-(level - 1) / 30));
  const breather = level % 5 === 4 ? 0.85 : 1;
  const target = Math.round((moves * pace * breather) / 50) * 50;
  const collect = level % 3 === 0 ? { t: level % kinds, count: Math.min(10 + Math.floor(level * 0.5), 30) } : null;
  return { level, kinds, moves, target, collect };
}

export function starsFor(score: number, target: number): 0 | 1 | 2 | 3 {
  if (score >= target * 2) return 3;
  if (score >= target * 1.5) return 2;
  if (score >= target) return 1;
  return 0;
}

// ─── Board ───────────────────────────────────────────────────────────────────

/** A fresh board with no ready-made matches and at least one possible move. */
export function freshBoard(kinds: number): Board {
  for (;;) {
    const b: Board = [];
    for (let r = 0; r < SIZE; r++) {
      const row: (Gem | null)[] = [];
      for (let c = 0; c < SIZE; c++) {
        let g: Gem;
        do g = newGem(kinds);
        while (
          (c >= 2 && row[c - 1]!.t === g.t && row[c - 2]!.t === g.t) ||
          (r >= 2 && b[r - 1]![c]!.t === g.t && b[r - 2]![c]!.t === g.t)
        );
        row.push(g);
      }
      b.push(row);
    }
    if (hasMove(b)) return b;
  }
}

export type Run = { cells: Pos[]; dir: "h" | "v" };

export function findRuns(b: Board): Run[] {
  const runs: Run[] = [];
  for (let r = 0; r < SIZE; r++) {
    let c = 0;
    while (c < SIZE) {
      const g = b[r]![c];
      let end = c + 1;
      while (g && g.sp !== "rb" && end < SIZE && b[r]![end] && b[r]![end]!.t === g.t && b[r]![end]!.sp !== "rb") end++;
      if (g && end - c >= 3) runs.push({ cells: Array.from({ length: end - c }, (_, i) => [r, c + i] as Pos), dir: "h" });
      c = end;
    }
  }
  for (let c = 0; c < SIZE; c++) {
    let r = 0;
    while (r < SIZE) {
      const g = b[r]![c];
      let end = r + 1;
      while (g && g.sp !== "rb" && end < SIZE && b[end]![c] && b[end]![c]!.t === g.t && b[end]![c]!.sp !== "rb") end++;
      if (g && end - r >= 3) runs.push({ cells: Array.from({ length: end - r }, (_, i) => [r + i, c] as Pos), dir: "v" });
      r = end;
    }
  }
  return runs;
}

export const adjacent = (a: Pos, b: Pos) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;

export function swap(b: Board, a: Pos, z: Pos): Board {
  const n = clone(b);
  const t = n[a[0]]![a[1]]!;
  n[a[0]]![a[1]] = n[z[0]]![z[1]]!;
  n[z[0]]![z[1]] = t;
  return n;
}

export function hasMove(b: Board): boolean {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (b[r]![c]?.sp === "rb") return true;
      for (const [dr, dc] of [[0, 1], [1, 0]] as const) {
        const r2 = r + dr;
        const c2 = c + dc;
        if (r2 >= SIZE || c2 >= SIZE) continue;
        if (findRuns(swap(b, [r, c], [r2, c2])).length) return true;
      }
    }
  }
  return false;
}

/** Shuffle the gems already on the board until a move exists (no free gems). */
export function reshuffle(b: Board): Board {
  const gems = b.flat().filter(Boolean) as Gem[];
  for (let tries = 0; tries < 200; tries++) {
    const pool = [...gems].sort(() => generator() - 0.5);
    const n: Board = Array.from({ length: SIZE }, (_, r) => Array.from({ length: SIZE }, (_, c) => pool[r * SIZE + c] ?? null));
    if (!findRuns(n).length && hasMove(n)) return n;
  }
  return b;
}

// ─── Resolving a move ────────────────────────────────────────────────────────

export type Step = { board: Board; cleared: number; collected: number[]; score: number };

const key = (p: Pos) => `${p[0]},${p[1]}`;

/** Expand a set of cells to clear by any striped or rainbow gems inside it. */
function detonate(b: Board, start: Set<string>): Set<string> {
  const out = new Set(start);
  const queue = [...start];
  while (queue.length) {
    const [r, c] = queue.pop()!.split(",").map(Number) as [number, number];
    const g = b[r]![c];
    if (!g?.sp) continue;
    const extra: Pos[] = [];
    if (g.sp === "h") for (let i = 0; i < SIZE; i++) extra.push([r, i]);
    if (g.sp === "v") for (let i = 0; i < SIZE; i++) extra.push([i, c]);
    if (g.sp === "rb") for (let rr = 0; rr < SIZE; rr++) for (let cc = 0; cc < SIZE; cc++) if (b[rr]![cc]?.t === g.t) extra.push([rr, cc]);
    for (const p of extra) {
      const k = key(p);
      if (!out.has(k) && b[p[0]]![p[1]]) {
        out.add(k);
        queue.push(k);
      }
    }
  }
  return out;
}

/** Remove a set of cells, let gems fall, and drop new ones in from the top. */
function clearAndFall(b: Board, cells: Set<string>, kinds: number, makes: { at: Pos; gem: Gem }[]): { board: Board; collected: number[] } {
  const n = clone(b);
  const collected = Array(GEM_FACES.length).fill(0) as number[];
  for (const k of cells) {
    const [r, c] = k.split(",").map(Number) as [number, number];
    const g = n[r]![c];
    if (g) collected[g.t]!++;
    n[r]![c] = null;
  }
  for (const m of makes) n[m.at[0]]![m.at[1]] = m.gem;
  for (let c = 0; c < SIZE; c++) {
    const column = [] as Gem[];
    for (let r = SIZE - 1; r >= 0; r--) if (n[r]![c]) column.push(n[r]![c]!);
    for (let r = SIZE - 1, i = 0; r >= 0; r--, i++) n[r]![c] = column[i] ?? newGem(kinds);
  }
  return { board: n, collected };
}

/**
 * Play a swap through to the end: every cascade as its own step, so the
 * screen can show them one by one. Returns [] if the swap makes no match.
 */
export function play(b: Board, a: Pos, z: Pos, kinds: number): Step[] {
  const ga = b[a[0]]![a[1]]!;
  const gz = b[z[0]]![z[1]]!;
  let board = swap(b, a, z);
  const steps: Step[] = [];

  // A rainbow swapped with anything clears every gem of that kind.
  if (ga.sp === "rb" || gz.sp === "rb") {
    const rbAt = ga.sp === "rb" ? z : a;
    const other = ga.sp === "rb" ? gz : ga;
    const cells = new Set<string>([key(rbAt)]);
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (board[r]![c]?.t === other.t && board[r]![c]?.sp !== "rb") cells.add(key([r, c]));
    const all = detonate(board, cells);
    const res = clearAndFall(board, all, kinds, []);
    board = res.board;
    steps.push({ board, cleared: all.size, collected: res.collected, score: all.size * 40 });
  }

  let combo = steps.length ? 2 : 1;
  for (let guard = 0; guard < 50; guard++) {
    const runs = findRuns(board);
    if (!runs.length) break;
    const cells = new Set<string>();
    const makes: { at: Pos; gem: Gem }[] = [];
    for (const run of runs) {
      run.cells.forEach((p) => cells.add(key(p)));
      if (run.cells.length >= 4) {
        const at = run.cells.find((p) => key(p) === key(a) || key(p) === key(z)) ?? run.cells[Math.floor(run.cells.length / 2)]!;
        const t = board[at[0]]![at[1]]!.t;
        makes.push({ at, gem: { id: nextId++, t, sp: run.cells.length >= 5 ? "rb" : run.dir } });
      }
    }
    const all = detonate(board, cells);
    makes.forEach((m) => all.add(key(m.at)));
    const res = clearAndFall(board, all, kinds, makes);
    board = res.board;
    const cleared = all.size - makes.length;
    steps.push({ board, cleared, collected: res.collected, score: cleared * 20 * combo });
    combo++;
  }
  if (!steps.length) return [];
  if (!hasMove(board)) steps.push({ board: reshuffle(board), cleared: 0, collected: Array(GEM_FACES.length).fill(0), score: 0 });
  return steps;
}
