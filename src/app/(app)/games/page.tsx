import Link from "next/link";
import { PageTitle } from "@/components/shell/PageTitle";
import { requirePair } from "@/server/auth/guard";
import { GAMES } from "@/lib/game-list";

export const metadata = { title: "Games" };

export default async function GamesPage() {
  await requirePair();
  return (
    <>
      <PageTitle title="Games" subtitle="Play together, even when you're apart." />
      <div className="grid grid-cols-2 gap-3">
        {GAMES.map((g) => (
          <Link key={g.slug} href={`/games/${g.slug}`} className={"flex min-h-40 flex-col justify-between gap-3 rounded-3xl bg-gradient-to-br p-4 text-white shadow-md transition-transform active:scale-[0.98] " + g.tone}>
            <span className="az-emoji text-4xl">{g.emoji}</span>
            <span className="flex flex-col gap-1">
              <span className="font-display text-title-md leading-tight">{g.title}</span>
              <span className="text-body-sm opacity-90">{g.blurb}</span>
              <span className="mt-1 w-fit rounded-full bg-white/20 px-2 py-0.5 text-label-sm">{g.tag}</span>
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
