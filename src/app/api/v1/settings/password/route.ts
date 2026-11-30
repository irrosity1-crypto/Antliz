import { z } from "zod";
import { apiUser } from "@/server/auth/guard";
import { db } from "@/server/db";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { problem } from "@/server/http/problem";
import { guard } from "@/server/http/rate-limit";
import { jsonBody } from "@/server/http/request";

const Body = z.object({ current: z.string().min(1), next: z.string().min(8, "At least 8 characters").max(200) });

export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const limited = guard("password", auth.user.id, { limit: 5, windowSeconds: 15 * 60 });
  if (limited) return limited;
  const parsed = Body.safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  if (!(await verifyPassword(auth.user.passwordHash, parsed.data.current))) {
    return problem.forbidden("Your current password isn't right.");
  }
  await db.user.update({ where: { id: auth.user.id }, data: { passwordHash: await hashPassword(parsed.data.next) } });
  return Response.json({ ok: true });
}
