import { apiUser } from "@/server/auth/guard";
import { db } from "@/server/db";

/** "Typing" lasts six seconds unless renewed, so a closed app stops on its own. */
export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const vault = new URL(req.url).searchParams.get("vault") === "1";
  const until = new Date(Date.now() + 6000);
  await db.user.update({
    where: { id: auth.user.id },
    data: vault ? { vaultTypingUntil: until } : { typingUntil: until },
  });
  return new Response(null, { status: 204 });
}
