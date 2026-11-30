import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, MapPin } from "lucide-react";
import { CategoryPicker, Checklist, Countdown, PlanActions } from "@/components/plans/PlanLive";
import { requirePair } from "@/server/auth/guard";
import { db } from "@/server/db";
import { categoryOf, whenLabel } from "@/lib/plans";

export default async function PlanPage({ params }: { params: Promise<{ planId: string }> }) {
  const { me, partner } = await requirePair();
  const { planId } = await params;
  const plan = await db.plan.findUnique({ where: { id: planId }, include: { items: { orderBy: { position: "asc" } } } });
  if (!plan) notFound();
  const c = categoryOf(plan.category);
  const by = plan.createdById === me.id ? "you" : partner?.displayName ?? "them";

  return (
    <>
      <Link href="/plans" className="-ml-2 mt-4 flex w-fit items-center gap-1 text-label-lg text-ink-secondary"><ChevronLeft size={18} /> Plans</Link>
      <section className="flex flex-col gap-5 rounded-3xl bg-gradient-to-br from-flame-500 to-flame-400 p-6 text-white shadow-lg">
        <div className="flex items-start gap-4">
          <span className="az-emoji text-5xl">{c.emoji}</span>
          <div className="flex flex-col gap-1">
            <span className="text-label-md uppercase opacity-80">{c.label} · planned by {by}</span>
            <h1 className="font-display text-headline-lg">{plan.title}</h1>
            <p className="text-body-md opacity-90">{whenLabel(plan.startsAt, plan.allDay)}</p>
            {plan.location && (
              <a href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(plan.location)} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-body-md underline">
                <MapPin size={14} /> {plan.location}
              </a>
            )}
          </div>
        </div>
        <Countdown to={plan.startsAt.toISOString()} />
      </section>
      <CategoryPicker planId={plan.id} current={plan.category} />
      {plan.notes && <p className="whitespace-pre-wrap rounded-3xl bg-surface p-5 text-body-lg text-ink-secondary shadow-sm">{plan.notes}</p>}
      <Checklist planId={plan.id} items={plan.items.map((i) => ({ id: i.id, text: i.text, done: i.done }))} />
      <PlanActions plan={{ id: plan.id, title: plan.title, startsAt: plan.startsAt.toISOString(), allDay: plan.allDay, location: plan.location, notes: plan.notes }} />
    </>
  );
}
