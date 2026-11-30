import { cookies } from "next/headers";
import { SESSION_COOKIE, clearSessionCookie, revokeSession } from "@/server/auth/session";
import { VAULT_COOKIE } from "@/server/vault";

export async function POST() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await revokeSession(token);
  await clearSessionCookie();
  jar.delete(VAULT_COOKIE);
  return new Response(null, { status: 204 });
}
