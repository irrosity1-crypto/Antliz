import { z } from "zod";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";
import { sendPush } from "@/server/push";
import { todayKey } from "@/lib/days";

export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const parsed = z.object({ answer: z.string().trim().min(1).max(1000) }).safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const day = todayKey();
  await db.dailyAnswer.upsert({
    where: { day_userId: { day, userId: auth.user.id } },
    create: { day, userId: auth.user.id, answer: parsed.data.answer },
    update: { answer: parsed.data.answer },
  });
  const partner = await partnerOf(auth.user.id);
  const theirs = partner
    ? await db.dailyAnswer.findUnique({ where: { day_userId: { day, userId: partner.id } } })
    : null;
  void sendPush(partner?.id, {
    title: `${auth.user.displayName} answered today's question`,
    body: theirs ? "You've both answered. Go see! 👀" : "Answer yours to see what they said.",
    url: "/home",
    tag: "question",
  });
  return new Response(null, { status: 204 });
}
