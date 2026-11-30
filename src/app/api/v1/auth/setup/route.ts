import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { db } from "@/server/db";
import { hashPassword } from "@/server/auth/password";
import { createSession, setSessionCookie } from "@/server/auth/session";
import { problem } from "@/server/http/problem";
import { guard } from "@/server/http/rate-limit";
import { clientIp, jsonBody } from "@/server/http/request";

const Person = z.object({
  displayName: z.string().trim().min(1).max(40),
  // Forgiving on purpose: spaces are dropped and case ignored, here and at sign-in.
  username: z.string().transform((v) => v.replace(/\s+/g, "").toLowerCase()).pipe(
    z.string().regex(/^[a-z0-9_.@-]{2,30}$/, "Username: 2–30 letters or numbers (no emoji)"),
  ),
  password: z.string().min(4, "At least 4 characters").max(200),
});
const Body = z.object({
  code: z.string().min(1),
  me: Person,
  partner: Person,
  togetherSince: z.string().date().optional(),
}).refine((b) => b.me.username !== b.partner.username, { message: "The two usernames must differ." });

function sameCode(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * One-time creation of the only two accounts that will ever exist. Once there
 * are users this route refuses forever, whatever code is sent.
 */
export async function POST(req: Request) {
  const limited = guard("setup", clientIp(req) ?? "unknown", { limit: 8, windowSeconds: 15 * 60 });
  if (limited) return limited;

  const expected = process.env.SETUP_CODE;
  if (!expected || expected.length < 8) return problem.forbidden("Setup is disabled: set SETUP_CODE (8+ characters).");
  if ((await db.user.count()) > 0) return problem.forbidden("Antliz is already set up.");

  const parsed = Body.safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const { code, me, partner, togetherSince } = parsed.data;
  if (!sameCode(code, expected)) return problem.forbidden("That setup code isn't right.");

  const [meHash, partnerHash] = await Promise.all([hashPassword(me.password), hashPassword(partner.password)]);
  const created = await db.$transaction(async (tx) => {
    const a = await tx.user.create({ data: { displayName: me.displayName, username: me.username, passwordHash: meHash } });
    await tx.user.create({ data: { displayName: partner.displayName, username: partner.username, passwordHash: partnerHash } });
    await tx.couple.upsert({
      where: { id: 1 },
      create: { id: 1, togetherSince: togetherSince ? new Date(togetherSince) : null },
      update: { togetherSince: togetherSince ? new Date(togetherSince) : null },
    });
    return a;
  });

  const { token, expiresAt } = await createSession(created.id, { ip: clientIp(req) });
  await setSessionCookie(token, expiresAt);
  return Response.json({ ok: true });
}
