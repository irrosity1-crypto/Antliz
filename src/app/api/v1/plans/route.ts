import { z } from "zod";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";
import { sendPush } from "@/server/push";
import { PlanFields } from "@/server/schemas";


export async function POST(req: Request) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const parsed = PlanFields.extend({ items: z.array(z.string().trim().min(1).max(200)).max(40).default([]) })
    .safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const { items, startsAt, ...rest } = parsed.data;
  const plan = await db.plan.create({
    data: {
      ...rest,
      notes: rest.notes || null,
      location: rest.location || null,
      startsAt: new Date(startsAt),
      createdById: auth.user.id,
      items: { create: items.map((text, position) => ({ text, position })) },
    },
  });
  const partner = await partnerOf(auth.user.id);
  void sendPush(partner?.id, { title: `${auth.user.displayName} planned something 📅`, body: plan.title, url: `/plans/${plan.id}`, tag: "plan" });
  return Response.json({ id: plan.id }, { status: 201 });
}
