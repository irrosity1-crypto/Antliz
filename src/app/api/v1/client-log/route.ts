import { apiUser } from "@/server/auth/guard";
import { guard } from "@/server/http/rate-limit";

/**
 * Diagnostics from phones: what the service worker and page did when a
 * notification was tapped. Written to the function log (read with
 * `vercel logs`), never stored, and capped so it can't be used to spam.
 */
export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const limited = guard("client-log", auth.user.id, { limit: 60, windowSeconds: 60 * 60 });
  if (limited) return limited;
  const text = (await req.text().catch(() => "")).slice(0, 2000);
  console.log(`[client-log] ${auth.user.displayName}: ${text}`);
  return new Response(null, { status: 204 });
}
