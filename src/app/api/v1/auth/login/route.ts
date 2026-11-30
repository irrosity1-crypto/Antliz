import { z } from "zod";
import { db } from "@/server/db";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { createSession, setSessionCookie } from "@/server/auth/session";
import { problem } from "@/server/http/problem";
import { guard } from "@/server/http/rate-limit";
import { clientIp, jsonBody } from "@/server/http/request";

// A real hash to verify against when the username doesn't exist, so a wrong
// username takes as long as a wrong password and reveals nothing.
let dummy: Promise<string> | null = null;
const dummyHash = () => (dummy ??= hashPassword("antliz-timing-equaliser"));

const Body = z.object({ username: z.string().trim().min(1).max(40), password: z.string().min(1).max(200) });

export async function POST(req: Request) {
  const ip = clientIp(req) ?? "unknown";
  const limited = guard("login", ip, { limit: 10, windowSeconds: 15 * 60 });
  if (limited) return limited;

  const parsed = Body.safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);

  const user = await db.user.findUnique({ where: { username: parsed.data.username.replace(/\s+/g, "").toLowerCase() } });
  const ok = await verifyPassword(user?.passwordHash ?? (await dummyHash()), parsed.data.password);
  if (!user || !ok) return problem.unauthorized("That username or password isn't right.");

  const { token, expiresAt } = await createSession(user.id, {
    ip,
    userAgent: req.headers.get("user-agent") ?? undefined,
  });
  await setSessionCookie(token, expiresAt);
  return Response.json({ ok: true });
}
