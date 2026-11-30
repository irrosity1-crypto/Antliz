import { z } from "zod";
import { apiUser } from "@/server/auth/guard";
import { finishCall } from "@/server/calls";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";

/** Hang up, decline, or give up ringing. Safe to call more than once. */
export async function POST(req: Request, ctx: { params: Promise<{ callId: string }> }) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const { callId } = await ctx.params;
  const parsed = z.object({ reason: z.enum(["ended", "declined", "missed"]).default("ended") }).safeParse((await jsonBody(req)) ?? {});
  if (!parsed.success) return problem.validation(parsed.error);
  const call = await db.call.findUnique({ where: { id: callId } });
  if (!call || (call.callerId !== auth.user.id && call.calleeId !== auth.user.id)) return problem.notFound();
  await finishCall(call, parsed.data.reason);
  return new Response(null, { status: 204 });
}
