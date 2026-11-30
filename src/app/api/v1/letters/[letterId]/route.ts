import { apiUser } from "@/server/auth/guard";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";

/** Only the author may take back a letter, and only before it has been opened. */
export async function DELETE(_req: Request, ctx: { params: Promise<{ letterId: string }> }) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const { letterId } = await ctx.params;
  const letter = await db.letter.findUnique({ where: { id: letterId } });
  if (!letter) return problem.notFound();
  if (letter.authorId !== auth.user.id) return problem.forbidden("Only the writer can take a letter back.");
  if (letter.openedAt) return problem.conflict("It's already been opened.");
  await db.letter.delete({ where: { id: letterId } });
  return new Response(null, { status: 204 });
}
