import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";
import { sendPush } from "@/server/push";
import { dealKnowMe } from "@/lib/knowme";
import { THIS_OR_THAT, type KnowMeState, type ThisOrThatState, type TicTacToeState } from "@/lib/games";
import { gameDto } from "@/server/games";

/** The open game of a kind (there is at most one), plus the last few finished. */
export async function GET(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const kind = new URL(req.url).searchParams.get("kind") ?? "";
  const [open, recent] = await Promise.all([
    db.game.findFirst({ where: { kind, status: "open" }, orderBy: { createdAt: "desc" } }),
    db.game.findMany({ where: { kind, status: "done" }, orderBy: { updatedAt: "desc" }, take: 10 }),
  ]);
  return Response.json({ open: open ? gameDto(open) : null, recent: recent.map(gameDto) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const me = auth.user;
  const parsed = z.object({ kind: z.enum(["knowme", "tictactoe", "thisorthat"]) }).safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const partner = await partnerOf(me.id);
  if (!partner) return problem.badRequest("You need someone to play with.");
  const { kind } = parsed.data;

  // One game of each kind at a time: starting again replaces an unfinished one.
  await db.game.updateMany({ where: { kind, status: "open" }, data: { status: "done" } });

  const state: KnowMeState | TicTacToeState | ThisOrThatState =
    kind === "thisorthat"
      ? { pairs: [...THIS_OR_THAT].sort(() => Math.random() - 0.5).slice(0, 10), picks: {} }
      : kind === "knowme"
      ? { subjectId: me.id, questionIds: dealKnowMe().map((q) => q.id), answers: null, guesses: null }
      : { x: me.id, o: partner.id, board: Array(9).fill(""), turn: me.id, winner: null, line: null };
  const game = await db.game.create({ data: { kind, createdById: me.id, state: state as unknown as Prisma.InputJsonValue } });

  if (kind === "thisorthat") {
    void sendPush(partner.id, { title: `${me.displayName} started This or That ⚡`, body: "10 quick choices. Let's see how alike you are!", url: "/games/thisorthat", tag: "game-tot" });
  }
  if (kind === "tictactoe") {
    void sendPush(partner.id, { title: `${me.displayName} challenged you to tic-tac-toe ❌⭕`, body: "They go first. Get ready!", url: "/games/tictactoe", tag: "game-ttt" });
  }
  return Response.json({ game: gameDto(game) }, { status: 201 });
}
