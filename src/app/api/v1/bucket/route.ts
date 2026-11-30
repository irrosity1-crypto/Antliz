import { z } from "zod";
import { apiUser } from "@/server/auth/guard";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";

export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const parsed = z
    .object({ text: z.string().trim().min(1).max(200), emoji: z.string().max(16).optional() })
    .safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const item = await db.bucketItem.create({
    data: { text: parsed.data.text, emoji: parsed.data.emoji || "✨", createdById: auth.user.id },
  });
  return Response.json({ id: item.id }, { status: 201 });
}
