import { apiUser } from "@/server/auth/guard";
import { hashPassword } from "@/server/auth/password";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";
import { openVaultSession } from "@/server/vault";
import { KeyMaterial } from "../_keys";

/** First time only: store the wrapped key and the auth-key hash. */
export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const parsed = KeyMaterial.safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const existing = await db.couple.findUnique({ where: { id: 1 } });
  if (existing?.vaultAuthHash) return problem.conflict("The vault already has a password.");

  const { salt, iterations, wrappedKey, wrapIv, authKey } = parsed.data;
  const data = {
    vaultSalt: salt,
    vaultIterations: iterations,
    vaultWrappedKey: wrappedKey,
    vaultWrapIv: wrapIv,
    vaultAuthHash: await hashPassword(authKey),
    vaultFailures: 0,
    vaultLockedTill: null,
  };
  await db.couple.upsert({ where: { id: 1 }, create: { id: 1, ...data }, update: data });
  await openVaultSession(auth.user.id);
  return Response.json({ ok: true });
}
