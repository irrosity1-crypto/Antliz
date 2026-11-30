import { apiUser } from "@/server/auth/guard";
import { closeVaultSession } from "@/server/vault";

export async function POST() {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  await closeVaultSession(auth.user.id);
  return new Response(null, { status: 204 });
}
