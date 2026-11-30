import { apiUser, partnerOf } from "@/server/auth/guard";
import { db } from "@/server/db";
import { guard } from "@/server/http/rate-limit";
import { sendPush } from "@/server/push";

const LINES = [
  "is thinking of you 💗",
  "misses you 🥺",
  "sent you a hug 🤗",
  "sent you a kiss 😘",
  "can't stop thinking about you 💭",
];

export async function POST() {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const limited = guard("nudge", auth.user.id, { limit: 20, windowSeconds: 60 * 60 });
  if (limited) return limited;
  await db.nudge.create({ data: { fromId: auth.user.id } });
  const partner = await partnerOf(auth.user.id);
  const line = LINES[Math.floor(Math.random() * LINES.length)];
  void sendPush(partner?.id, { title: `${auth.user.displayName} ${line}`, body: "Tap to send one back.", url: "/home", tag: "nudge", urgent: true });
  return new Response(null, { status: 204 });
}
