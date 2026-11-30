import { z } from "zod";
import { apiUser } from "@/server/auth/guard";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";

const Body = z.object({
  displayName: z.string().trim().min(1).max(40).optional(),
  togetherSince: z.string().date().nullable().optional(),
});

export async function PATCH(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const parsed = Body.safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const { displayName, togetherSince } = parsed.data;
  if (displayName) await db.user.update({ where: { id: auth.user.id }, data: { displayName } });
  if (togetherSince !== undefined) {
    const value = togetherSince ? new Date(togetherSince) : null;
    await db.couple.upsert({ where: { id: 1 }, create: { id: 1, togetherSince: value }, update: { togetherSince: value } });
  }
  return Response.json({ ok: true });
}
