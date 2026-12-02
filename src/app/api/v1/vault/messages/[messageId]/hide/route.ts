import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { vaultUser } from "@/server/vault";

/** Delete for me: gone from your side of the vault, still there for them. */
export async function POST(_req: Request, ctx: { params: Promise<{ messageId: string }> }) {
  const auth = await vaultUser();
  if ("response" in auth) return auth.response;
  const { messageId } = await ctx.params;
  const msg = await db.vaultMessage.findUnique({ where: { id: messageId }, select: { hiddenFor: true } });
  if (!msg) return problem.notFound();
  if (!msg.hiddenFor.includes(auth.user.id)) {
    await db.vaultMessage.update({ where: { id: messageId }, data: { hiddenFor: { push: auth.user.id } } });
  }
  return new Response(null, { status: 204 });
}
