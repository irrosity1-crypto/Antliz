import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { KnowMe } from "@/components/games/KnowMe";
import { EmojiLevels, MemoryLevels } from "@/components/games/LevelGames";
import { LoveGems } from "@/components/games/LoveGems";
import { TicTacToe, TruthOrDare } from "@/components/games/MiniGames";
import { LoveDice, LoveWheel, ThisOrThat } from "@/components/games/OurGames";
import { requirePair } from "@/server/auth/guard";
import { GAMES } from "@/lib/game-list";

export default async function GamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const meta = GAMES.find((g) => g.slug === slug);
  if (!meta) notFound();
  const { me, partner } = await requirePair();
  const people = { me: { id: me.id, name: me.displayName }, partner: { id: partner?.id ?? "", name: partner?.displayName ?? "them" } };

  const game = {
    gems: <LoveGems {...people} />,
    knowme: <KnowMe {...people} />,
    thisorthat: <ThisOrThat {...people} />,
    tictactoe: <TicTacToe {...people} />,
    truthordare: <TruthOrDare partnerName={people.partner.name} myName={people.me.name} />,
    lovedice: <LoveDice partnerName={people.partner.name} myName={people.me.name} />,
    lovewheel: <LoveWheel partnerName={people.partner.name} myName={people.me.name} />,
    memory: <MemoryLevels {...people} />,
    emojiquiz: <EmojiLevels {...people} />,
  }[meta.slug];

  return (
    <>
      <Link href="/games" className="-ml-2 mt-4 flex w-fit items-center gap-1 text-label-lg text-ink-secondary"><ChevronLeft size={18} /> Games</Link>
      <header className="-mt-2 flex items-center justify-center gap-2 text-center">
        <span className="az-emoji text-3xl">{meta.emoji}</span>
        <h1 className="font-display text-headline-md text-ink">{meta.title}</h1>
      </header>
      {game}
    </>
  );
}
