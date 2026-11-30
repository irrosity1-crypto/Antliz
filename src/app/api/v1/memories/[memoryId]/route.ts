import { apiUser } from "@/server/auth/guard";
import { db } from "@/server/db";

export async function DELETE(_req: Request, ctx: { params: Promise<{ memoryId: string }> }) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const { memoryId } = await ctx.params;
  await db.memory.delete({ where: { id: memoryId } }).catch(() => null);
  return new Response(null, { status: 204 });
}
