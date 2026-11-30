import { z } from "zod";
import { apiUser } from "@/server/auth/guard";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";
import { sourceOf } from "@/server/push";

/** The bell: newest 60 notifications and how many are unread. */
export async function GET() {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const userId = auth.user.id;
  const [items, unread] = await Promise.all([
    db.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 60 }),
    db.notification.count({ where: { userId, readAt: null } }),
  ]);
  // Keep the inbox tidy: anything older than 90 days goes.
  void db.notification.deleteMany({ where: { userId, createdAt: { lt: new Date(Date.now() - 90 * 864e5) } } }).catch(() => {});
  return Response.json(
    {
      unread,
      items: items.map((n) => ({ id: n.id, title: n.title, body: n.body, url: n.url, tag: n.tag, source: sourceOf(n.url, n.tag), mediaId: n.mediaId, createdAt: n.createdAt.toISOString(), read: n.readAt !== null })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** Mark one, or all, as read. */
export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const parsed = z.object({ id: z.string().max(40).optional(), all: z.boolean().optional() }).safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const where = parsed.data.all ? { userId: auth.user.id, readAt: null } : { userId: auth.user.id, id: parsed.data.id ?? "" };
  await db.notification.updateMany({ where, data: { readAt: new Date() } });
  const unread = await db.notification.count({ where: { userId: auth.user.id, readAt: null } });
  return Response.json({ unread });
}
