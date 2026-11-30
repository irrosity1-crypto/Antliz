import { hashPassword } from "@/server/auth/password";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";
import { vaultUser } from "@/server/vault";
import { KeyMaterial } from "../_keys";

/** Change the vault password: the same data key, re-wrapped under the new one. */
export async function POST(req: Request) {
  const auth = await vaultUser();
  if ("response" in auth) return auth.response;
  const parsed = KeyMaterial.safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const { salt, iterations, wrappedKey, wrapIv, authKey } = parsed.data;
  await db.couple.update({
    where: { id: 1 },
    data: {
      vaultSalt: salt,
      vaultIterations: iterations,
      vaultWrappedKey: wrappedKey,
      vaultWrapIv: wrapIv,
      vaultAuthHash: await hashPassword(authKey),
    },
  });
  return Response.json({ ok: true });
}
