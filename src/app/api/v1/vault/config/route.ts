import { apiUser } from "@/server/auth/guard";
import { db } from "@/server/db";

/** Whether a vault password exists yet, and the public KDF parameters. */
export async function GET() {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const couple = await db.couple.findUnique({ where: { id: 1 } });
  const configured = Boolean(couple?.vaultAuthHash);
  return Response.json({
    configured,
    salt: configured ? couple!.vaultSalt : null,
    iterations: configured ? couple!.vaultIterations : null,
    lockedUntil: couple?.vaultLockedTill && couple.vaultLockedTill > new Date() ? couple.vaultLockedTill.toISOString() : null,
  });
}
