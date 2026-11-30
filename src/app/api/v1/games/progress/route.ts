import { z } from "zod";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";
import { sendPush } from "@/server/push";

const KINDS = ["gems", "memory", "emojiquiz"] as const;
const NAMES: Record<(typeof KINDS)[number], string> = { gems: "Love Gems 💎", memory: "Memory Match 🧠", emojiquiz: "Emoji Quiz 🎬" };

/** Your progress and theirs in one levelled game. */
export async function GET(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const kind = z.enum(KINDS).safeParse(new URL(req.url).searchParams.get("kind"));
  if (!kind.success) return problem.badRequest("Unknown game.");
  const partner = await partnerOf(auth.user.id);
  const rows = await db.gameProgress.findMany({ where: { kind: kind.data, userId: { in: [auth.user.id, partner?.id ?? ""] } } });
  const mine = rows.find((r) => r.userId === auth.user.id);
  const theirs = rows.find((r) => r.userId === partner?.id);
  return Response.json(
    { mine: { level: mine?.level ?? 1, stars: (mine?.stars ?? {}) as Record<string, number> }, partner: { level: theirs?.level ?? 1 } },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** Record a finished level: best stars kept, next level unlocked. */
export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const parsed = z
    .object({ kind: z.enum(KINDS), level: z.number().int().min(1).max(100_000), stars: z.number().int().min(1).max(3) })
    .safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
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

  // Every fifth level is worth telling the other one about.
  if (unlocked > row.level && level % 5 === 0) {
    const partner = await partnerOf(auth.user.id);
    void sendPush(partner?.id, { title: `${auth.user.displayName} beat level ${level} in ${NAMES[kind]}`, body: "Can you catch up? 😏", url: `/games/${kind}`, tag: `progress-${kind}` });
  }
  return Response.json({ level: unlocked, stars: best });
}
