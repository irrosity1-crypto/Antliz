import { z } from "zod";
import { apiUser } from "@/server/auth/guard";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";

type Ctx = { params: Promise<{ itemId: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const { itemId } = await ctx.params;
  const parsed = z
    .object({
      favorite: z.boolean().optional(),
      album: z.string().trim().max(40).nullable().optional(),
      caption: z.string().trim().max(300).nullable().optional(),
    })
    .safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const item = await db.galleryItem.update({ where: { id: itemId }, data: parsed.data }).catch(() => null);
  if (!item) return problem.notFound();
  return Response.json({ ok: true });
}

/** Removes it from the gallery only; the same photo in chat stays where it is. */
export async function DELETE(_req: Request, ctx: Ctx) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const { itemId } = await ctx.params;
  await db.galleryItem.delete({ where: { id: itemId } }).catch(() => null);
  return new Response(null, { status: 204 });
}
