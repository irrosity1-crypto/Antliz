import { apiUser } from "@/server/auth/guard";
import { drawFor } from "@/server/daily";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { guard } from "@/server/http/rate-limit";
import { todayKey } from "@/lib/days";

/** Swap today's question, but only before either of you has answered it. */
export async function POST() {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const limited = guard("shuffle", auth.user.id, { limit: 15, windowSeconds: 60 * 60 });
  if (limited) return limited;
  const day = todayKey();
  if ((await db.dailyAnswer.count({ where: { day } })) > 0) {
    return problem.conflict("Someone already answered today's question.");
  }
  const q = await drawFor(day, true);
  return Response.json({ text: q.text, category: q.category });
}
