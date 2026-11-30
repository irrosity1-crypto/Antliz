import Link from "next/link";
import { BookHeart, MapPin, Plus } from "lucide-react";
import { PageTitle } from "@/components/shell/PageTitle";
import { MemoryPhotos } from "@/components/memories/MemoryPhotos";
import { DeleteMemory } from "@/components/memories/DeleteMemory";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { requirePair } from "@/server/auth/guard";
import { db } from "@/server/db";
import { mediaRef } from "@/lib/media-url";

export const metadata = { title: "Memories" };

export default async function MemoriesPage() {
  const { me, partner } = await requirePair();
  const memories = await db.memory.findMany({
    include: { media: { include: { media: true }, orderBy: { position: "asc" } } },
    orderBy: { happenedOn: "desc" },
  });
  const who = (id: string) => (id === me.id ? "You" : partner?.displayName ?? "Them");

  let lastYear = "";
  return (
    <>
      <PageTitle
        title="Our story"
        subtitle="Every moment worth keeping."
        action={<Link href="/memories/new" className={buttonClasses("primary", "sm")}><Plus size={18} /> Memory</Link>}
      />
      {memories.length === 0 ? (
        <EmptyState
          icon={<BookHeart size={22} />}
          title="Write your first chapter"
          body="The first date, the first trip, the first time you laughed until it hurt. Add a memory with photos and a few words."
          action={<Link href="/memories/new" className={buttonClasses()}>Add a memory</Link>}
        />
      ) : (
        <ol className="relative flex flex-col gap-5 border-l-2 border-flame-100 pl-5">
          {memories.map((m) => {
            const year = String(m.happenedOn.getUTCFullYear());
            const showYear = year !== lastYear;
            lastYear = year;
            const media = m.media.filter((x) => !x.media.deletedAt).map((x) => mediaRef(x.media));
            return (
              <li data-reveal key={m.id} id={m.id} className="relative flex flex-col gap-3">
                {showYear && <span className="-ml-5 -translate-x-1/2 self-start rounded-full bg-accent px-3 py-1 text-label-md text-on-accent">{year}</span>}
                <span aria-hidden className="absolute -left-[1.72rem] top-[1.4rem] size-3 rounded-full bg-accent ring-4 ring-[var(--ll-bg)]" style={{ top: showYear ? "3.6rem" : "1.4rem" }} />
                <article className="flex flex-col gap-3 rounded-3xl bg-surface p-4 shadow-sm">
                  <header className="flex items-start gap-3">
                    {m.mood && <span className="az-emoji text-3xl">{m.mood}</span>}
                    <div className="flex min-w-0 flex-1 flex-col">
                      <h2 className="font-display text-headline-sm text-ink">{m.title}</h2>
                      <p className="flex flex-wrap items-center gap-x-2 text-body-sm text-ink-muted">
                        {m.happenedOn.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}
                        {m.place && <span className="flex items-center gap-1"><MapPin size={12} />{m.place}</span>}
                        <span>· by {who(m.authorId)}</span>
                      </p>
                    </div>
                    <DeleteMemory id={m.id} />
                  </header>
                  {media.length > 0 && <MemoryPhotos media={media} />}
                  {m.body && <p className="whitespace-pre-wrap text-body-lg text-ink-secondary">{m.body}</p>}
                </article>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
