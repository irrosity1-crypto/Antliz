import { z } from "zod";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { callDto, expireIfStale, finishCall } from "@/server/calls";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { guard } from "@/server/http/rate-limit";
import { jsonBody } from "@/server/http/request";
import { sendPush } from "@/server/push";

const Body = z.object({ kind: z.enum(["audio", "video"]), offer: z.string().min(10).max(60_000) });

/** Start a call: store the caller's connection description and ring the other phone. */
export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const me = auth.user;
  const limited = guard("call", me.id, { limit: 20, windowSeconds: 10 * 60 });
  if (limited) return limited;
  const parsed = Body.safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const partner = await partnerOf(me.id);
  if (!partner) return problem.badRequest("There's nobody to call yet.");

  // Anything of ours still open (a dropped tab, a call that never ended) is closed first.
  const open = await db.call.findMany({
    where: { OR: [{ callerId: me.id }, { calleeId: me.id }], status: { in: ["ringing", "active"] } },
  });
  for (const c of open) {
    const fresh = await expireIfStale(c);
    if (fresh.status === "ringing" && fresh.calleeId === me.id) {
      return problem.conflict(`${partner.displayName} is already calling you.`);
    }
    await finishCall(fresh, "ended");
  }

  const call = await db.call.create({
    data: { callerId: me.id, calleeId: partner.id, kind: parsed.data.kind, offer: parsed.data.offer },
  });
  void sendPush(partner.id, {
    title: `${me.displayName} is ${call.kind === "video" ? "video " : ""}calling you`,
    body: "Tap to answer",
    url: "/home",
    tag: "call",
    urgent: true,
  });
  return Response.json({ call: callDto(call, me.id) }, { status: 201 });
}
