import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { db } from "@/server/db";
import { gameDto } from "@/server/games";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";
import { sendPush } from "@/server/push";
import { judge, type KnowMeState, type ThisOrThatState, type TicTacToeState } from "@/lib/games";

type Ctx = { params: Promise<{ gameId: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const { gameId } = await ctx.params;
  const game = await db.game.findUnique({ where: { id: gameId } });
  if (!game) return problem.notFound();
  return Response.json({ game: gameDto(game) }, { headers: { "Cache-Control": "no-store" } });
}

const Move = z.object({
  answers: z.array(z.number().int().min(0).max(3)).max(20).optional(),
  guesses: z.array(z.number().int().min(0).max(3)).max(20).optional(),
  cell: z.number().int().min(0).max(8).optional(),
  picks: z.array(z.number().int().min(0).max(1)).max(20).optional(),
});

export async function POST(req: Request, ctx: Ctx) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const me = auth.user;
  const { gameId } = await ctx.params;
  const parsed = Move.safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const game = await db.game.findUnique({ where: { id: gameId } });
  if (!game || game.status !== "open") return problem.conflict("This game is over.");
  const partner = await partnerOf(me.id);
  const save = (state: unknown, done = false) =>
    db.game.update({ where: { id: game.id }, data: { state: state as Prisma.InputJsonValue, status: done ? "done" : "open" } });

  if (game.kind === "knowme") {
    const s = game.state as unknown as KnowMeState;
    const n = s.questionIds.length;
    if (me.id === s.subjectId && !s.answers && parsed.data.answers?.length === n) {
      const next = await save({ ...s, answers: parsed.data.answers });
      void sendPush(partner?.id, { title: `${me.displayName} answered ${n} questions about themselves 🤔`, body: "How well do you know them? Guess now!", url: "/games/knowme", tag: "game-knowme" });
      return Response.json({ game: gameDto(next) });
    }
    if (me.id !== s.subjectId && s.answers && !s.guesses && parsed.data.guesses?.length === n) {
      const score = parsed.data.guesses.filter((g, i) => g === s.answers![i]).length;
      const next = await save({ ...s, guesses: parsed.data.guesses }, true);
      void sendPush(s.subjectId, { title: `${me.displayName} scored ${score}/${n} on you 💯`, body: score === n ? "A perfect score! 😍" : "See what they got wrong 👀", url: "/games/knowme", tag: "game-knowme" });
      return Response.json({ game: gameDto(next) });
    }
    return problem.conflict("Not your turn.");
  }

  if (game.kind === "tictactoe") {
    const s = game.state as unknown as TicTacToeState;
    const cell = parsed.data.cell;
    if (s.winner || s.turn !== me.id || cell === undefined || s.board[cell]) return problem.conflict("Not your turn.");
    const board = [...s.board];
    board[cell] = me.id === s.x ? "x" : "o";
    const { winner, line } = judge(board);
    const turn = me.id === s.x ? s.o : s.x;
    const next = await save({ ...s, board, turn, winner, line }, Boolean(winner));
    const title = winner === "draw" ? "It's a draw 🤝" : winner ? `${me.displayName} won tic-tac-toe 🏆` : `Your move ❌⭕`;
    void sendPush(partner?.id, { title, body: winner ? "Rematch?" : `${me.displayName} played. Your turn!`, url: "/games/tictactoe", tag: "game-ttt" });
    return Response.json({ game: gameDto(next) });
  }
  if (game.kind === "thisorthat") {
    const s = game.state as unknown as ThisOrThatState;
    if (s.picks[me.id] || parsed.data.picks?.length !== s.pairs.length) return problem.conflict("Already answered.");
    const picks = { ...s.picks, [me.id]: parsed.data.picks };
    const done = Object.keys(picks).length >= 2;
    const next = await save({ ...s, picks }, done);
    if (done && partner) {
      const theirs = picks[partner.id]!;
      const same = parsed.data.picks.filter((p, i) => p === theirs[i]).length;
      void sendPush(partner.id, { title: `You two matched ${same * 10}% ⚡`, body: `${me.displayName} finished This or That. See the results!`, url: "/games/thisorthat", tag: "game-tot" });
    } else {
      void sendPush(partner?.id, { title: `${me.displayName} answered This or That ⚡`, body: "Your turn: 10 quick choices.", url: "/games/thisorthat", tag: "game-tot" });
    }
    return Response.json({ game: gameDto(next) });
  }
  return problem.badRequest("Unknown game.");
}
