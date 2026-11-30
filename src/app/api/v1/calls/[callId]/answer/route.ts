import { z } from "zod";
import { apiUser } from "@/server/auth/guard";
import { callDto, expireIfStale, settleCallNotification } from "@/server/calls";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";

export async function POST(req: Request, ctx: { params: Promise<{ callId: string }> }) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const { callId } = await ctx.params;
  const parsed = z.object({ answer: z.string().min(10).max(60_000) }).safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const found = await db.call.findUnique({ where: { id: callId } });
  if (!found || found.calleeId !== auth.user.id) return problem.notFound();
  const call = await expireIfStale(found);
  if (call.status !== "ringing") return problem.conflict("This call has already ended.");
  const active = await db.call.update({
    where: { id: callId },
    data: { status: "active", answer: parsed.data.answer, answeredAt: new Date() },
  });
  void settleCallNotification(active, "").catch(() => {});
  return Response.json({ call: callDto(active, auth.user.id) });
}
