import { z } from "zod";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { db } from "@/server/db";
import { TICK_PER, tick } from "@/server/games";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";
import { sendPush } from "@/server/push";

/** Games you level up by beating a level. */
const LEVEL_KINDS = ["gems", "memory", "emojiquiz"] as const;
/** Games you level up by playing; the client may only count its own solo plays. */
const CLIENT_TICK_KINDS = ["truthordare", "lovedice", "lovewheel"] as const;
const ALL = [...LEVEL_KINDS, ...(Object.keys(TICK_PER) as (keyof typeof TICK_PER)[])] as const;

const NAMES: Record<(typeof LEVEL_KINDS)[number], string> = {
  gems: "Love Gems \u{1F48E}",
  memory: "Memory Match \u{1F9E0}",
  emojiquiz: "Emoji Quiz \u{1F3AC}",
};

/** Your progress and theirs in one game. */
export async function GET(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const kind = new URL(req.url).searchParams.get("kind") ?? "";
  if (!(ALL as readonly string[]).includes(kind)) return problem.badRequest("Unknown game.");
  const partner = await partnerOf(auth.user.id);
  const rows = await db.gameProgress.findMany({ where: { kind, userId: { in: [auth.user.id, partner?.id ?? ""] } } });
  const mine = rows.find((r) => r.userId === auth.user.id);
  const theirs = rows.find((r) => r.userId === partner?.id);
  const stars = (mine?.stars ?? {}) as Record<string, number>;
  const per = TICK_PER[kind as keyof typeof TICK_PER];
  return Response.json(
    {
      mine: { level: mine?.level ?? 1, stars, count: stars.count ?? 0, per: per ?? null },
      partner: { level: theirs?.level ?? 1 },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

const Body = z.union([
  z.object({ kind: z.enum(LEVEL_KINDS), level: z.number().int().min(1).max(100_000), stars: z.number().int().min(1).max(3) }),
  z.object({ kind: z.enum(CLIENT_TICK_KINDS), tick: z.literal(true) }),
]);

export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const parsed = Body.safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);

  if ("tick" in parsed.data) {
    const res = await tick(auth.user.id, parsed.data.kind);
    return Response.json(res);
  }

  // Beating a level: best stars kept, next level unlocked.
  const { kind, level, stars } = parsed.data;
  const row = await db.gameProgress.upsert({
    where: { userId_kind: { userId: auth.user.id, kind } },
    create: { userId: auth.user.id, kind },
    update: {},
  });
  if (level > row.level) return problem.badRequest("That level isn't unlocked yet.");
  const best = { ...(row.stars as Record<string, number>) };
  best[level] = Math.max(best[level] ?? 0, stars);
  const unlocked = Math.max(row.level, level + 1);
  await db.gameProgress.update({ where: { id: row.id }, data: { stars: best, level: unlocked } });

  if (unlocked > row.level && level % 5 === 0) {
    const partner = await partnerOf(auth.user.id);
    void sendPush(partner?.id, { title: `${auth.user.displayName} beat level ${level} in ${NAMES[kind]}`, body: "Can you catch up? \u{1F60F}", url: `/games/${kind}`, tag: `progress-${kind}` });
  }
  return Response.json({ level: unlocked, stars: best });
}
