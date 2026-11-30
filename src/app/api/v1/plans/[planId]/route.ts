import { z } from "zod";
import { apiUser, partnerOf } from "@/server/auth/guard";
import { sendPush } from "@/server/push";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { jsonBody } from "@/server/http/request";
import { PlanFieldsBase } from "@/server/schemas";

type Ctx = { params: Promise<{ planId: string }> };

const Body = PlanFieldsBase.partial().extend({
  addItem: z.string().trim().min(1).max(200).optional(),
  toggleItemId: z.string().max(40).optional(),
  removeItemId: z.string().max(40).optional(),
});

export async function PATCH(req: Request, ctx: Ctx) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const { planId } = await ctx.params;
  const parsed = Body.safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  const plan = await db.plan.findUnique({ where: { id: planId }, include: { items: true } });
  if (!plan) return problem.notFound();

  const { addItem, toggleItemId, removeItemId, startsAt, ...fields } = parsed.data;
  if (Object.keys(fields).length || startsAt) {
    await db.plan.update({ where: { id: planId }, data: { ...fields, ...(startsAt ? { startsAt: new Date(startsAt) } : {}) } });
  }
  if (addItem) await db.planItem.create({ data: { planId, text: addItem, position: plan.items.length } });
  const tell = (body: string) => partnerOf(auth.user.id).then((p) => sendPush(p?.id, { title: `${plan.title} 📅`, body, url: `/plans/${planId}`, tag: `plan-${planId}` }));
  if (addItem) void tell(`${auth.user.displayName} added "${addItem}" to the to-do list`);
  const toggled = plan.items.find((i) => i.id === toggleItemId);
  if (toggled) await db.planItem.update({ where: { id: toggled.id }, data: { done: !toggled.done } });
  if (toggled && !toggled.done) void tell(`${auth.user.displayName} ticked off "${toggled.text}" ✅`);
  if (startsAt || fields.title || fields.location || fields.category) void tell(`${auth.user.displayName} changed the plan details`);
  if (removeItemId) await db.planItem.deleteMany({ where: { id: removeItemId, planId } });
  return Response.json({ ok: true });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const auth = await apiUser();
  if ("response" in auth) return auth.response;
  const { planId } = await ctx.params;
  await db.plan.delete({ where: { id: planId } }).catch(() => null);
  return new Response(null, { status: 204 });
}
