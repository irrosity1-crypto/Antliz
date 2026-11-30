import { z } from "zod";
import { apiUser } from "@/server/auth/guard";
import { problem } from "@/server/http/problem";
import { guard } from "@/server/http/rate-limit";
import { jsonBody } from "@/server/http/request";
import { createTicket } from "@/server/media/service";

const Body = z.object({ mime: z.string().min(3).max(100), sizeBytes: z.number().int().positive() });

export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const limited = guard("media-ticket", auth.user.id, { limit: 120, windowSeconds: 60 });
  if (limited) return limited;
  const parsed = Body.safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const result = await createTicket(auth.user.id, parsed.data.mime, parsed.data.sizeBytes);
  if ("error" in result) return problem.badRequest(result.error!);
  return Response.json({ mediaId: result.media.id, upload: result.upload });
}
