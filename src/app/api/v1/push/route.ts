import { z } from "zod";
import { apiUser } from "@/server/auth/guard";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";
import { sendPush } from "@/server/push";

const Sub = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
});

export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const parsed = Sub.safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const { endpoint, keys } = parsed.data;
  await db.pushSubscription.upsert({
    where: { endpoint },
    create: { userId: auth.user.id, endpoint, keys },
    update: { userId: auth.user.id, keys },
  });
  void sendPush(auth.user.id, { title: "Antliz 💗", body: "Notifications are on. This is how you'll hear from each other.", url: "/home", tag: "welcome" });
  return new Response(null, { status: 204 });
}

export async function DELETE(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const parsed = z.object({ endpoint: z.string().max(1000) }).safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  await db.pushSubscription.deleteMany({ where: { userId: auth.user.id, endpoint: parsed.data.endpoint } });
  return new Response(null, { status: 204 });
}
