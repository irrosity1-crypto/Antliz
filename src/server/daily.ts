import { db } from "@/server/db";
import { allQuestionKeys, questionByKey, type Question } from "@/lib/questions";

/**
 * Today's question. The first person to open the app each day draws one at
 * random from those never used before; the other gets the same one. Because
 * every pick is recorded, no question ever comes back.
 */
export async function questionForDay(day: string): Promise<Question> {
  const existing = await db.dailyPick.findUnique({ where: { day } });
  if (existing) {
    const q = questionByKey(existing.questionKey);
    if (q) return q;
  }
  return drawFor(day, false);
}

/** Draw a fresh question for the day. `replace` swaps out today's (the shuffle button). */
export async function drawFor(day: string, replace: boolean): Promise<Question> {
  const used = new Set((await db.dailyPick.findMany({ select: { questionKey: true } })).map((p) => p.questionKey));
  let pool = allQuestionKeys().filter((k) => !used.has(k));
  if (pool.length === 0) pool = allQuestionKeys(); // after ~7 years, start over
  const key = pool[Math.floor(Math.random() * pool.length)]!;
  try {
    if (replace) {
      // The replaced question stays "used" under a retired key so it never returns.
      const old = await db.dailyPick.findUnique({ where: { day } });
      if (old) await db.dailyPick.update({ where: { day }, data: { day: `${day}#${Date.now()}` } });
    }
    await db.dailyPick.create({ data: { day, questionKey: key } });
    return questionByKey(key)!;
  } catch {
    // Both phones drew at the same instant: whichever saved first wins.
    const winner = await db.dailyPick.findUnique({ where: { day } });
    return questionByKey(winner!.questionKey)!;
  }
}
