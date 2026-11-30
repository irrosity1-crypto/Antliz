import { z } from "zod";
import { apiUser } from "@/server/auth/guard";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";
import { completeUpload } from "@/server/media/service";
import { mediaRef } from "@/lib/media-url";

const Body = z.object({
  width: z.number().int().positive().max(20000).optional(),
  height: z.number().int().positive().max(20000).optional(),
});

export async function POST(req: Request, ctx: { params: Promise<{ mediaId: string }> }) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const { mediaId } = await ctx.params;
  const parsed = Body.safeParse((await jsonBody(req)) ?? {});
  if (!parsed.success) return problem.validation(parsed.error);
  const result = await completeUpload(auth.user.id, mediaId, parsed.data);
  if ("error" in result) return problem.badRequest(result.error!);
  return Response.json({ media: mediaRef(result.media) });
}
