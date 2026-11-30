import { apiUser } from "@/server/auth/guard";
import { iceServers } from "@/server/calls";

export async function GET() {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  return Response.json({ iceServers: await iceServers() }, { headers: { "Cache-Control": "no-store" } });
}
