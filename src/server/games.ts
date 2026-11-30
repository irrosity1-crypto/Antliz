import { db } from "@/server/db";
import type { Game } from "@prisma/client";
import type { GameDto } from "@/lib/games";

export function gameDto(g: Game): GameDto {
  return {
    id: g.id,
    kind: g.kind as GameDto["kind"],
    createdById: g.createdById,
    status: g.status as GameDto["status"],
    state: g.state as unknown as GameDto["state"],
    updatedAt: g.updatedAt.toISOString(),
  };
}


/**
 * Games that level up by playing rather than by beating a level: how many
 * plays (cards, rolls, spins, finished rounds) make one level.
 */
export const TICK_PER = {
  tictactoe: 1,
  knowme: 1,
  thisorthat: 1,
  truthordare: 5,
  lovedice: 5,
  lovewheel: 3,
} as const;
export type TickKind = keyof typeof TICK_PER;

/** Count one play; the level follows from the count. Returns the new level. */
export async function tick(userId: string, kind: TickKind): Promise<{ level: number; count: number; leveledUp: boolean }> {
  const row = await db.gameProgress.upsert({
    where: { userId_kind: { userId, kind } },
    create: { userId, kind },
    update: {},
  });
  const count = (((row.stars as { count?: number }) ?? {}).count ?? 0) + 1;
  const level = 1 + Math.floor(count / TICK_PER[kind]);
  await db.gameProgress.update({ where: { id: row.id }, data: { stars: { count }, level } });
  return { level, count, leveledUp: level > row.level };
}

/** Couple games level up together. */
export async function tickBoth(userIds: (string | undefined)[], kind: TickKind) {
  const results = await Promise.all(userIds.filter(Boolean).map((id) => tick(id!, kind)));
  return results[0];
}

export async function levelOf(userId: string, kind: string): Promise<number> {
  const row = await db.gameProgress.findUnique({ where: { userId_kind: { userId, kind } } });
  return row?.level ?? 1;
}
