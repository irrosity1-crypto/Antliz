import { z } from "zod";
import { apiUser } from "@/server/auth/guard";
import { findMessage, toDto } from "@/server/chat/service";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";

type Ctx = { params: Promise<{ messageId: string }> };

const EDIT_WINDOW_MS = 15 * 60 * 1000;

export async function PATCH(req: Request, ctx: Ctx) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const { messageId } = await ctx.params;
  const parsed = z.object({ body: z.string().trim().min(1).max(5000) }).safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);

  const msg = await db.message.findUnique({ where: { id: messageId } });
  if (!msg || msg.deletedAt) return problem.notFound();
  if (msg.authorId !== auth.user.id) return problem.forbidden("You can only edit your own messages.");
  if (Date.now() - msg.createdAt.getTime() > EDIT_WINDOW_MS) {
    return problem.forbidden("Messages can be edited for 15 minutes.");
  }
  await db.message.update({ where: { id: messageId }, data: { body: parsed.data.body, editedAt: new Date() } });
  return Response.json({ message: toDto((await findMessage(messageId))!) });
}

/** Unsend: leaves an "unsent" marker, like WhatsApp's delete for everyone. */
export async function DELETE(_req: Request, ctx: Ctx) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const { messageId } = await ctx.params;
  const msg = await db.message.findUnique({ where: { id: messageId } });
  if (!msg) return problem.notFound();
  if (msg.authorId !== auth.user.id) return problem.forbidden("You can only unsend your own messages.");
  await db.message.update({ where: { id: messageId }, data: { deletedAt: new Date(), body: null } });
  return new Response(null, { status: 204 });
}
