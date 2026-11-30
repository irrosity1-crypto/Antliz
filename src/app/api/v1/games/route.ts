import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { db } from "@/server/db";
import { gameDto, levelOf } from "@/server/games";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";
import { sendPush } from "@/server/push";
import { dealKnowMe } from "@/lib/knowme";
import {
  TTT_GAMES_PER_MODE,
  TTT_MODES,
  knowMeCount,
  thisOrThatPool,
  type DuelState,
  type KnowMeState,
  type ThisOrThatState,
  type TicTacToeState,
} from "@/lib/games";

const DUEL_NAMES = { gems: "Love Gems 💎", memory: "Memory Match 🧠", emojiquiz: "Emoji Quiz 🎬" } as const;

/**
 * The open game of a kind plus the last few finished. Duels are different:
 * several can be open at once (one per game), so they come back as lists.
 */
export async function GET(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const kind = new URL(req.url).searchParams.get("kind") ?? "";
  if (kind === "duel") {
    const [open, recent] = await Promise.all([
      db.game.findMany({ where: { kind, status: "open" }, orderBy: { createdAt: "desc" }, take: 20 }),
      db.game.findMany({ where: { kind, status: "done" }, orderBy: { updatedAt: "desc" }, take: 20 }),
    ]);
    return Response.json({ open: open.map(gameDto), recent: recent.map(gameDto) }, { headers: { "Cache-Control": "no-store" } });
  }
  const [open, recent] = await Promise.all([
    db.game.findFirst({ where: { kind, status: "open" }, orderBy: { createdAt: "desc" } }),
    db.game.findMany({ where: { kind, status: "done" }, orderBy: { updatedAt: "desc" }, take: 10 }),
  ]);
  return Response.json({ open: open ? gameDto(open) : null, recent: recent.map(gameDto) }, { headers: { "Cache-Control": "no-store" } });
}

const Body = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("knowme") }),
  z.object({ kind: z.literal("thisorthat") }),
  z.object({ kind: z.literal("tictactoe"), mode: z.number().int().min(0).max(TTT_MODES.length - 1).default(0) }),
  z.object({
    kind: z.literal("duel"),
    game: z.enum(["gems", "memory", "emojiquiz"]),
    level: z.number().int().min(1).max(100_000),
    seed: z.number().int().min(0).max(2 ** 31),
    score: z.number().int().min(0).max(10_000_000),
  }),
]);

export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const me = auth.user;
  const parsed = Body.safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const partner = await partnerOf(me.id);
  if (!partner) return problem.badRequest("You need someone to play with.");
  const body = parsed.data;
  const save = (kind: string, state: unknown) =>
    db.game.create({ data: { kind, createdById: me.id, state: state as Prisma.InputJsonValue } });

  if (body.kind === "duel") {
    // A new challenge on the same game replaces your unanswered one.
    const mine = await db.game.findMany({ where: { kind: "duel", status: "open", createdById: me.id } });
    const stale = mine.filter((g) => (g.state as unknown as DuelState).game === body.game).map((g) => g.id);
    if (stale.length) await db.game.updateMany({ where: { id: { in: stale } }, data: { status: "done" } });
    const state: DuelState = { game: body.game, level: body.level, seed: body.seed, challengerId: me.id, scores: { [me.id]: body.score } };
    const game = await save("duel", state);
    const what = body.game === "memory" ? `${body.score} moves` : body.game === "emojiquiz" ? `${body.score}/5` : body.score.toLocaleString();
    void sendPush(partner.id, {
      title: `⚔️ ${me.displayName} challenged you`,
      body: `${DUEL_NAMES[body.game]} level ${body.level}: beat ${what}!`,
      url: `/games/${body.game}`,
      tag: `duel-${body.game}`,
    });
    return Response.json({ game: gameDto(game) }, { status: 201 });
  }

  // One open game of each kind at a time: starting again replaces an unfinished one.
  await db.game.updateMany({ where: { kind: body.kind, status: "open" }, data: { status: "done" } });

  if (body.kind === "knowme") {
    const level = await levelOf(me.id, "knowme");
    const state: KnowMeState & { level: number } = {
      subjectId: me.id,
      questionIds: dealKnowMe(knowMeCount(level)).map((q) => q.id),
      answers: null,
      guesses: null,
      level,
    };
    return Response.json({ game: gameDto(await save("knowme", state)) }, { status: 201 });
  }

  if (body.kind === "thisorthat") {
    const level = await levelOf(me.id, "thisorthat");
    const pairs = [...thisOrThatPool(level)].sort(() => Math.random() - 0.5).slice(0, 10);
    const state: ThisOrThatState & { level: number } = { pairs, picks: {}, level };
    void sendPush(partner.id, { title: `${me.displayName} started This or That ⚡`, body: `Level ${level}: 10 quick choices. How alike are you?`, url: "/games/thisorthat", tag: "game-tot" });
    return Response.json({ game: gameDto(await save("thisorthat", state)) }, { status: 201 });
  }

  // Tic-tac-toe: bigger boards unlock as you play more games together.
  const level = await levelOf(me.id, "tictactoe");
  const unlocked = Math.min(TTT_MODES.length, 1 + Math.floor((level - 1) / TTT_GAMES_PER_MODE));
  if (body.mode >= unlocked) return problem.forbidden("Play a few more games to unlock that board.");
  const mode = TTT_MODES[body.mode]!;
  const state: TicTacToeState = {
    x: me.id,
    o: partner.id,
    size: mode.size,
    win: mode.win,
    board: Array(mode.size * mode.size).fill(""),
    turn: me.id,
    winner: null,
    line: null,
  };
  void sendPush(partner.id, { title: `${me.displayName} challenged you to tic-tac-toe ❌⭕`, body: `${mode.label}. They go first!`, url: "/games/tictactoe", tag: "game-ttt" });
  return Response.json({ game: gameDto(await save("tictactoe", state)) }, { status: 201 });
}
