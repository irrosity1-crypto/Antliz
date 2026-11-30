import Link from "next/link";
import { CalendarHeart, MapPin, Plus } from "lucide-react";
import { PageTitle } from "@/components/shell/PageTitle";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { requirePair } from "@/server/auth/guard";
import { db } from "@/server/db";
import { categoryOf, whenLabel } from "@/lib/plans";

export const metadata = { title: "Plans" };

export default async function PlansPage() {
  await requirePair();
  const now = new Date();
  const dayAgo = new Date(now.getTime() - 12 * 3_600_000);
  const [upcoming, past] = await Promise.all([
    db.plan.findMany({ where: { startsAt: { gte: dayAgo } }, include: { items: true }, orderBy: { startsAt: "asc" } }),
    db.plan.findMany({ where: { startsAt: { lt: dayAgo } }, orderBy: { startsAt: "desc" }, take: 30 }),
  ]);

  return (
    <>
      <PageTitle
        title="Our plans"
        subtitle="Dates, trips and the days we're counting down to."
        action={<Link href="/plans/new" className={buttonClasses("primary", "sm")}><Plus size={18} /> Plan</Link>}
      />
      <Link href="/bucket" className="flex items-center justify-between rounded-3xl bg-amber-50 px-5 py-4 text-amber-900 shadow-sm">
        <span className="text-title-md">Our bucket list</span>
        <span className="az-emoji text-2xl">{"\u{1FAA3}"}</span>
      </Link>
      {upcoming.length === 0 ? (
        <EmptyState icon={<CalendarHeart size={22} />} title="Nothing planned yet" body="Plan a date night, a trip, or mark an anniversary. You'll both get a countdown." action={<Link href="/plans/new" className={buttonClasses()}>Make a plan</Link>} />
      ) : (
        <ul data-reveal-stagger className="flex flex-col gap-3">
          {upcoming.map((p) => {
            const c = categoryOf(p.category);
            const done = p.items.filter((i) => i.done).length;
            const days = Math.ceil((p.startsAt.getTime() - now.getTime()) / 86_400_000);
            return (
              <li key={p.id}>
                <Link href={`/plans/${p.id}`} className="flex items-center gap-4 rounded-3xl bg-surface p-4 shadow-sm">
                  <span className="az-emoji grid size-14 shrink-0 place-items-center rounded-2xl bg-flame-50 text-3xl">{c.emoji}</span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-title-md text-ink">{p.title}</span>
                    <span className="text-body-sm text-ink-secondary">{whenLabel(p.startsAt, p.allDay)}</span>
                    {p.location && <span className="flex items-center gap-1 truncate text-body-sm text-ink-muted"><MapPin size={12} /> {p.location}</span>}
                    {p.items.length > 0 && <span className="text-label-md text-ink-muted">{done}/{p.items.length} ready</span>}
                  </span>
                  <span className="flex flex-col items-center rounded-2xl bg-accent-tint px-3 py-2 text-accent">
                    <span className="font-display text-headline-sm leading-none">{days <= 0 ? "Now" : days}</span>
                    {days > 0 && <span className="text-label-sm">{days === 1 ? "day" : "days"}</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {past.length > 0 && (
        <section data-reveal className="flex flex-col gap-2">
          <h2 className="text-label-md uppercase text-ink-muted">Been there, done that</h2>
          {past.map((p) => (
            <Link key={p.id} href={`/plans/${p.id}`} className="flex items-center gap-3 rounded-2xl px-2 py-2 text-ink-secondary">
              <span className="az-emoji text-xl">{categoryOf(p.category).emoji}</span>
              <span className="flex-1 truncate text-body-md">{p.title}</span>
              <span className="text-body-sm text-ink-muted">{p.startsAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "2-digit" })}</span>
            </Link>
          ))}
        </section>
      )}
    </>
  );
}
