import { z } from "zod";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";
import { sendPush } from "@/server/push";

export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const parsed = z
    .object({
      title: z.string().trim().min(1).max(120),
      body: z.string().trim().min(1).max(20_000),
      openOn: z.string().date(),
    })
    .safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const partner = await partnerOf(auth.user.id);
  if (!partner) return problem.badRequest("There's nobody to write to yet.");
  const letter = await db.letter.create({
    data: {
      authorId: auth.user.id,
      recipientId: partner.id,
      title: parsed.data.title,
      body: parsed.data.body,
      openOn: new Date(`${parsed.data.openOn}T00:00:00Z`),
    },
  });
  void sendPush(partner.id, {
    title: `${auth.user.displayName} sealed a letter for you 💌`,
    body: `"${letter.title}" opens on ${parsed.data.openOn}.`,
    url: "/letters",
    tag: "letter",
  });
  return Response.json({ id: letter.id }, { status: 201 });
}
