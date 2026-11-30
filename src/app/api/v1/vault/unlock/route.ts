import { z } from "zod";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { verifyPassword } from "@/server/auth/password";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { guard } from "@/server/http/rate-limit";
import { jsonBody } from "@/server/http/request";
import { sendPush } from "@/server/push";
import { MAX_FAILURES, openVaultSession } from "@/server/vault";

/**
 * Prove the vault password (as a derived auth key) and receive the wrapped
 * data key. Every fifth wrong attempt locks the vault for both of you, for
 * longer each time, and tells both phones.
 */
export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const limited = guard("vault-unlock", auth.user.id, { limit: 12, windowSeconds: 10 * 60 });
  if (limited) return limited;
  const parsed = z.object({ authKey: z.string().min(10).max(400) }).safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);

  const couple = await db.couple.findUnique({ where: { id: 1 } });
  if (!couple?.vaultAuthHash) return problem.badRequest("The vault has no password yet.");
  if (couple.vaultLockedTill && couple.vaultLockedTill > new Date()) {
    return problem.tooMany(`Too many wrong tries. The vault is locked until ${couple.vaultLockedTill.toISOString()}.`);
  }

  if (!(await verifyPassword(couple.vaultAuthHash, parsed.data.authKey))) {
    const failures = couple.vaultFailures + 1;
    const lockNow = failures % MAX_FAILURES === 0;
    const minutes = Math.min(15 * 2 ** (failures / MAX_FAILURES - 1), 24 * 60);
    await db.couple.update({
      where: { id: 1 },
      data: { vaultFailures: failures, vaultLockedTill: lockNow ? new Date(Date.now() + minutes * 60_000) : undefined },
    });
    if (lockNow) {
      const alert = { title: "🔒 Vault locked", body: "Too many wrong vault passwords were tried.", url: "/vault", tag: "vault-alert", urgent: true };
      void sendPush(auth.user.id, alert);
      void partnerOf(auth.user.id).then((p) => sendPush(p?.id, alert));
    }
    const left = MAX_FAILURES - (failures % MAX_FAILURES);
    return problem.forbidden(lockNow ? `Wrong password. The vault is locked for ${minutes} minutes.` : `Wrong password. ${left} ${left === 1 ? "try" : "tries"} left.`);
  }

  await db.couple.update({ where: { id: 1 }, data: { vaultFailures: 0, vaultLockedTill: null } });
  await openVaultSession(auth.user.id);
  return Response.json({ wrappedKey: couple.vaultWrappedKey, wrapIv: couple.vaultWrapIv });
}
