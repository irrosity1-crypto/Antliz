import { apiUser } from "@/server/auth/guard";
import { callDto, expireIfStale } from "@/server/calls";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";

export async function GET(_req: Request, ctx: { params: Promise<{ callId: string }> }) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const { callId } = await ctx.params;
  const call = await db.call.findUnique({ where: { id: callId } });
  if (!call || (call.callerId !== auth.user.id && call.calleeId !== auth.user.id)) return problem.notFound();
  return Response.json({ call: callDto(await expireIfStale(call), auth.user.id) }, { headers: { "Cache-Control": "no-store" } });
}
