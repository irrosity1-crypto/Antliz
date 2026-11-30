import { apiUser } from "@/server/auth/guard";
import { callDto, expireIfStale } from "@/server/calls";
import { db } from "@/server/db";

/** The call ringing for me right now, if any. Polled by every open screen. */
export async function GET() {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const call = await db.call.findFirst({
    where: { calleeId: auth.user.id, status: "ringing" },
    orderBy: { createdAt: "desc" },
  });
  if (!call) return Response.json({ call: null }, { headers: { "Cache-Control": "no-store" } });
  const fresh = await expireIfStale(call);
  const caller = await db.user.findUnique({ where: { id: fresh.callerId }, select: { displayName: true } });
  return Response.json(
    { call: fresh.status === "ringing" ? { ...callDto(fresh, auth.user.id), callerName: caller?.displayName ?? "" } : null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
