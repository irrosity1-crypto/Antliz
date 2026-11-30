import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Lock } from "lucide-react";
import { TakeBack } from "@/components/letters/TakeBack";
import { requirePair } from "@/server/auth/guard";
import { db } from "@/server/db";

const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export default async function LetterPage({ params }: { params: Promise<{ letterId: string }> }) {
  const { me, partner } = await requirePair();
  const { letterId } = await params;
  const letter = await db.letter.findUnique({ where: { id: letterId } });
  if (!letter || (letter.authorId !== me.id && letter.recipientId !== me.id)) notFound();

  const ready = letter.openOn <= new Date();
  const isRecipient = letter.recipientId === me.id;
  // The body never leaves the server before its day, for either of you.
  if (ready && isRecipient && !letter.openedAt) {
    await db.letter.update({ where: { id: letter.id }, data: { openedAt: new Date() } });
  }
  const from = letter.authorId === me.id ? "You" : partner?.displayName ?? "Them";
  const to = isRecipient ? me.displayName : partner?.displayName ?? "them";

  return (
    <>
      <Link href="/letters" className="-ml-2 mt-4 flex w-fit items-center gap-1 text-label-lg text-ink-secondary"><ChevronLeft size={18} /> Letters</Link>
      {ready ? (
        <article className="ll-rise relative flex flex-col gap-5 rounded-3xl bg-[#fffaf3] p-7 shadow-lg" style={{ backgroundImage: "repeating-linear-gradient(transparent 0 31px, rgba(174,49,28,0.07) 31px 32px)" }}>
          <p className="text-label-md uppercase text-ink-muted">{letter.title}</p>
          <p className="font-display text-headline-sm text-ink">Dear {to},</p>
          <div className="whitespace-pre-wrap font-display text-body-lg leading-8 text-ink">{letter.body}</div>
          <p className="self-end font-display text-headline-sm text-accent">With love, {from} <span className="az-emoji">{"\u{1F48C}"}</span></p>
          <p className="text-body-sm text-ink-muted">Written {fmt(letter.createdAt)}</p>
        </article>
      ) : (
        <section className="flex flex-col items-center gap-4 rounded-3xl bg-nebula-100 p-10 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-nebula-500 text-white"><Lock size={28} /></span>
          <h1 className="font-display text-headline-md text-nebula-800">{letter.title}</h1>
          <p className="text-body-md text-nebula-600">Sealed until {fmt(letter.openOn)}. Not even you can read it back now.</p>
          {letter.authorId === me.id && !letter.openedAt && <TakeBack id={letter.id} />}
        </section>
      )}
    </>
  );
}
