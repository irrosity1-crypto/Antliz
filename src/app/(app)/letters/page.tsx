import Link from "next/link";
import { Lock, Mail, MailOpen, PenLine } from "lucide-react";
import { PageTitle } from "@/components/shell/PageTitle";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { requirePair } from "@/server/auth/guard";
import { db } from "@/server/db";

export const metadata = { title: "Letters" };

const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export default async function LettersPage() {
  const { me, partner } = await requirePair();
  const letters = await db.letter.findMany({ orderBy: { openOn: "asc" }, select: { id: true, title: true, openOn: true, openedAt: true, authorId: true, recipientId: true } });
  const now = new Date();
  const forMe = letters.filter((l) => l.recipientId === me.id);
  const fromMe = letters.filter((l) => l.authorId === me.id);

  return (
    <>
      <PageTitle
        title="Open-when letters"
        subtitle="Sealed until the day you choose."
        action={<Link href="/letters/new" className={buttonClasses("primary", "sm")}><PenLine size={16} /> Write</Link>}
      />
      {letters.length === 0 ? (
        <EmptyState icon={<Mail size={22} />} title="No letters yet" body={`Write ${partner?.displayName ?? "them"} a letter to open on your anniversary, their birthday, or "when you miss me".`} action={<Link href="/letters/new" className={buttonClasses()}>Write a letter</Link>} />
      ) : (
        <>
          {forMe.length > 0 && (
            <section data-reveal className="flex flex-col gap-2">
              <h2 className="text-label-md uppercase text-ink-muted">For you</h2>
              {forMe.map((l) => {
                const ready = l.openOn <= now;
                const Icon = l.openedAt ? MailOpen : ready ? Mail : Lock;
                return (
                  <Link key={l.id} href={ready ? `/letters/${l.id}` : "#"} aria-disabled={!ready} className={"flex items-center gap-4 rounded-3xl p-4 shadow-sm " + (ready && !l.openedAt ? "bg-nebula-100" : "bg-surface") + (ready ? "" : " pointer-events-none")}>
                    <span className={"grid size-12 place-items-center rounded-2xl " + (ready ? "bg-nebula-500 text-white" : "bg-surface-elevated text-ink-muted")}><Icon size={22} /></span>
                    <span className="flex flex-1 flex-col">
                      <span className="text-title-md text-ink">{l.title}</span>
                      <span className="text-body-sm text-ink-secondary">
                        {l.openedAt ? `Opened ${fmt(l.openedAt)}` : ready ? "Ready to open" : `Opens ${fmt(l.openOn)} · ${Math.ceil((l.openOn.getTime() - now.getTime()) / 86_400_000)} days`}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </section>
          )}
          {fromMe.length > 0 && (
            <section data-reveal className="flex flex-col gap-2">
              <h2 className="text-label-md uppercase text-ink-muted">You wrote</h2>
              {fromMe.map((l) => (
                <Link key={l.id} href={`/letters/${l.id}`} className="flex items-center gap-4 rounded-3xl bg-surface p-4 shadow-sm">
                  <span className="grid size-12 place-items-center rounded-2xl bg-flame-50 text-accent"><Mail size={22} /></span>
                  <span className="flex flex-1 flex-col">
                    <span className="text-title-md text-ink">{l.title}</span>
                    <span className="text-body-sm text-ink-secondary">{l.openedAt ? `${partner?.displayName ?? "They"} opened it ${fmt(l.openedAt)}` : `Sealed until ${fmt(l.openOn)}`}</span>
                  </span>
                </Link>
              ))}
            </section>
          )}
        </>
      )}
    </>
  );
}
