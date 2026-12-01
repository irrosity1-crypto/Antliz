import { z } from "zod";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { db } from "@/server/db";
import { guard } from "@/server/http/rate-limit";
import { jsonBody } from "@/server/http/request";
import { sendPush } from "@/server/push";

const LINES = [
  "is thinking of you 💗",
  "misses you 🥺",
  "sent you a hug 🤗",
  "sent you a kiss 😘",
  "can't stop thinking about you 💭",
];

const Body = z.object({ note: z.string().trim().max(200).optional() });

export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const limited = guard("nudge", auth.user.id, { limit: 20, windowSeconds: 60 * 60 });
  if (limited) return limited;
  const parsed = Body.safeParse(await jsonBody(req));
  const note = (parsed.success && parsed.data.note) || null;
  await db.nudge.create({ data: { fromId: auth.user.id, note } });
  const partner = await partnerOf(auth.user.id);
  const line = LINES[Math.floor(Math.random() * LINES.length)];
  void sendPush(partner?.id, {
    title: note ? `💗 ${auth.user.displayName} is thinking of you` : `${auth.user.displayName} ${line}`,
    body: note ?? "Tap to send one back.",
    url: "/home",
    tag: "nudge",
    urgent: true,
  });
  return new Response(null, { status: 204 });
}
