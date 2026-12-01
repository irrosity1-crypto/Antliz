import Link from "next/link";
import { CalendarHeart, ChevronRight, Mail } from "lucide-react";
import { AppSetup } from "@/components/shell/AppSetup";
import { AvatarView } from "@/components/ui/AvatarView";
import { HeartCoin, HeroTilt } from "@/components/fx/HeroTilt";
import { DailyQuestion } from "@/components/home/DailyQuestion";
import { Mood } from "@/components/home/Mood";
import { Nudge } from "@/components/home/Nudge";
import { requirePair } from "@/server/auth/guard";
import { db } from "@/server/db";
import { daysTogether, nextAnniversary, startOfToday, todayKey } from "@/lib/days";
import { CATEGORIES } from "@/lib/questions";
import { questionForDay } from "@/server/daily";
import { APP_NAME } from "@/lib/brand";

export const metadata = { title: APP_NAME };

function countdown(to: Date) {
  const ms = to.getTime() - Date.now();
  const days = Math.floor(ms / 86_400_000);
  if (days >= 1) return `in ${days} day${days === 1 ? "" : "s"}`;
  const hours = Math.max(0, Math.floor(ms / 3_600_000));
  return hours >= 1 ? `in ${hours}h` : "soon";
}

export default async function Home() {
  const { me, partner } = await requirePair();
  const partnerName = partner?.displayName ?? "them";
  const day = todayKey();
  const dayStart = startOfToday();

  const question = await questionForDay(day);
  const [couple, nextPlan, answers, nudges, sentNudges, theirNote, myNote, letters, recent, memories] = await Promise.all([
    db.couple.findUnique({ where: { id: 1 } }),
    db.plan.findFirst({ where: { startsAt: { gte: new Date() } }, orderBy: { startsAt: "asc" } }),
    db.dailyAnswer.findMany({ where: { day } }),
    partner ? db.nudge.count({ where: { fromId: partner.id, createdAt: { gte: dayStart } } }) : 0,
    db.nudge.count({ where: { fromId: me.id, createdAt: { gte: dayStart } } }),
    partner ? db.nudge.findFirst({ where: { fromId: partner.id, createdAt: { gte: dayStart }, note: { not: null } }, orderBy: { createdAt: "desc" }, select: { note: true } }) : null,
    db.nudge.findFirst({ where: { fromId: me.id, createdAt: { gte: dayStart }, note: { not: null } }, orderBy: { createdAt: "desc" }, select: { note: true } }),
    db.letter.count({ where: { recipientId: me.id, openOn: { lte: new Date() }, openedAt: null } }),
    db.galleryItem.findMany({ include: { media: true }, orderBy: { createdAt: "desc" }, take: 6 }),
    db.memory.findMany({
      select: { id: true, title: true, happenedOn: true, mood: true, media: { select: { media: { select: { id: true, mime: true, deletedAt: true } } }, orderBy: { position: "asc" }, take: 1 } },
      orderBy: { happenedOn: "desc" },
    }),
  ]);

  const mineAnswer = answers.find((a) => a.userId === me.id)?.answer ?? null;
  const theirAnswer = partner ? answers.find((a) => a.userId === partner.id)?.answer ?? null : null;
  const [, mm, dd] = day.split("-");
  const onThisDay = memories.filter((m) => {
    const iso = m.happenedOn.toISOString();
    return iso.slice(5, 7) === mm && iso.slice(8, 10) === dd && iso.slice(0, 4) !== day.slice(0, 4);
  });

  const since = couple?.togetherSince ?? null;
  const anniversary = since ? nextAnniversary(since) : null;

  return (
    <>
      {/* The hero: a warm gradient that runs up behind the bell, soft light,
          slowly floating hearts, and the two of you at the centre. */}
      <header data-parallax-root className="relative -mx-4 -mt-[4.5rem] overflow-hidden rounded-b-[2rem] bg-gradient-to-br from-flame-100 via-dawn-50 to-amber-100 px-6 pb-5 pt-[calc(env(safe-area-inset-top)+4.25rem)] text-center text-ink shadow-md">
        <span aria-hidden data-parallax="0.35" className="pointer-events-none absolute -left-16 -top-10 size-48 rounded-full bg-white/60 blur-3xl" />
        <span aria-hidden data-parallax="-0.25" className="pointer-events-none absolute -bottom-20 -right-10 size-56 rounded-full bg-nebula-200/50 blur-3xl" />
        <span aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:radial-gradient(var(--flame-300)_1.5px,transparent_1.5px)] [background-size:18px_18px]" />
        {["left-[8%] top-[30%]", "right-[10%] top-[22%]", "left-[18%] bottom-[18%]", "right-[20%] bottom-[26%]", "left-[48%] top-[12%]"].map((pos, i) => (
          <span key={pos} aria-hidden data-parallax={i % 2 ? "0.6" : "0.9"} className={"pointer-events-none absolute " + pos}>
            <span className="az-emoji az-drift block text-base opacity-50" style={{ animationDelay: `${i * 1.3}s` }}>{i % 2 ? "✨" : "💗"}</span>
          </span>
        ))}

        <HeroTilt className="relative flex flex-col items-center gap-1.5">
          <div className="mb-1 flex items-center">
            <AvatarView mine name={me.displayName} avatarId={me.avatarId} size={56} className="bg-white p-0.5 shadow-sm" />
            <HeartCoin days={since ? daysTogether(since) : null} />
            {partner ? <AvatarView name={partner.displayName} avatarId={partner.avatarId} size={56} className="bg-white p-0.5 shadow-sm" /> : <span className="size-[60px] rounded-full bg-white/70" />}
          </div>
          <p className="text-label-sm uppercase tracking-[0.25em] text-ink-secondary">{me.displayName} &amp; {partner?.displayName ?? "..."}</p>
          {since ? (
            <>
              <h1 className="font-display text-[40px] leading-none text-ink">{daysTogether(since).toLocaleString()}</h1>
              <p className="text-body-sm font-medium text-ink">
                days together · since {since.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}
              </p>
              {anniversary && (
                <p className="mt-1 rounded-full bg-white/80 px-3.5 py-1 text-label-lg text-ink shadow-sm ring-1 ring-black/5">
                  {anniversary.inDays === 0 ? `🎉 Happy ${anniversary.years}-year anniversary!` : `💍 ${anniversary.years}-year anniversary in ${anniversary.inDays} days`}
                </p>
              )}
            </>
          ) : (
            <>
              <h1 className="font-display text-display-lg">Us</h1>
              <Link href="/settings" className="rounded-full bg-white/80 px-4 py-1.5 text-label-lg text-ink shadow-sm">Set the day you got together</Link>
            </>
          )}
        </HeroTilt>
      </header>

      <AppSetup />

      {letters > 0 && (
        <Link data-reveal href="/letters" className="ll-rise flex items-center gap-4 rounded-3xl bg-nebula-100 p-4 shadow-sm">
          <span className="grid size-11 place-items-center rounded-full bg-nebula-500 text-white"><Mail size={20} /></span>
          <span className="flex-1 text-title-md text-nebula-800">{letters === 1 ? "A letter is ready to open 💌" : `${letters} letters are ready to open 💌`}</span>
          <ChevronRight className="text-nebula-500" />
        </Link>
      )}

      <Nudge key={day} partnerName={partnerName} received={nudges} sent={sentNudges} theirNote={theirNote?.note ?? null} myNote={myNote?.note ?? null} />

      <Mood
        me={{ name: me.displayName, mood: me.mood, note: me.moodNote, at: me.moodAt?.toISOString() ?? null }}
        partner={partner ? { name: partner.displayName, mood: partner.mood, note: partner.moodNote, at: partner.moodAt?.toISOString() ?? null } : null}
      />

      {nextPlan ? (
        <Link data-reveal href={`/plans/${nextPlan.id}`} className="flex items-center gap-4 rounded-3xl bg-surface p-5 shadow-sm">
          <span className="grid size-12 place-items-center rounded-2xl bg-amber-100 text-amber-700"><CalendarHeart /></span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-label-md uppercase text-amber-700">Next up · {countdown(nextPlan.startsAt)}</span>
            <span className="truncate text-title-md text-ink">{nextPlan.title}</span>
          </span>
          <ChevronRight className="text-ink-muted" />
        </Link>
      ) : (
        <Link data-reveal href="/plans/new" className="flex items-center gap-4 rounded-3xl border-2 border-dashed border-line p-5 text-ink-secondary">
          <CalendarHeart /> Plan your next date
        </Link>
      )}

      <DailyQuestion question={question.text} category={CATEGORIES[question.category]} canShuffle={answers.length === 0} mine={mineAnswer} theirs={mineAnswer ? theirAnswer : null} theyAnswered={Boolean(theirAnswer)} partnerName={partnerName} />

      {onThisDay.length > 0 && (
        <section data-reveal className="flex flex-col gap-3 rounded-3xl bg-amber-50 p-5 shadow-sm">
          <span className="text-label-md uppercase text-amber-700">On this day</span>
          {onThisDay.map((m) => (
            <Link key={m.id} href={`/memories#${m.id}`} className="flex items-center gap-3">
              <span className="az-emoji text-2xl">{m.mood ?? "📸"}</span>
              <span className="flex-1 text-title-md text-ink">{m.title}</span>
              <span className="text-body-sm text-amber-700">{new Date().getFullYear() - m.happenedOn.getUTCFullYear()}y ago</span>
            </Link>
          ))}
        </section>
      )}

      <section data-reveal className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-headline-sm">Our memories</h2>
          <Link href={memories.length ? "/memories" : "/memories/new"} className="text-label-lg text-accent">{memories.length ? "See all" : "Add one"}</Link>
        </div>
        {memories.length === 0 ? (
          <Link href="/memories/new" className="flex items-center gap-4 rounded-3xl border-2 border-dashed border-line p-5 text-ink-secondary">
            <span className="az-emoji text-3xl">{"\u{1F4F8}"}</span> Save your first memory together
          </Link>
        ) : (
          <div data-reveal-stagger className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
            {memories.slice(0, 8).map((m) => {
              const cover = m.media[0]?.media;
              const photo = cover && !cover.deletedAt && cover.mime.startsWith("image/") ? cover.id : null;
              return (
                <Link key={m.id} href={`/memories#${m.id}`} className="relative flex h-48 w-36 shrink-0 flex-col justify-end overflow-hidden rounded-3xl bg-gradient-to-br from-flame-400 to-nebula-400 p-3 text-white shadow-md">
                  {photo && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={`/api/v1/media/${photo}`} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
                  )}
                  <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                  {!photo && m.mood && <span className="az-emoji absolute left-3 top-3 text-3xl">{m.mood}</span>}
                  <span className="relative line-clamp-2 text-title-md leading-tight">{m.title}</span>
                  <span className="relative text-label-sm opacity-85">{m.happenedOn.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}</span>
                </Link>
              );
            })}
            <Link href="/memories/new" className="grid h-48 w-28 shrink-0 place-items-center rounded-3xl border-2 border-dashed border-line text-center text-label-lg text-ink-secondary">
              + Add<br />memory
            </Link>
          </div>
        )}
      </section>

      {recent.length > 0 && (
        <section data-reveal className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-headline-sm">Latest photos</h2>
            <Link href="/gallery" className="text-label-lg text-accent">See all</Link>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {recent.map((g) => (
              <Link data-photo key={g.id} href="/gallery" className="aspect-square overflow-hidden rounded-2xl bg-surface-elevated">
                {g.media.mime.startsWith("video/") ? (
                  <video src={`/api/v1/media/${g.mediaId}#t=0.1`} muted playsInline preload="metadata" className="size-full object-cover" />
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={`/api/v1/media/${g.mediaId}`} alt="" loading="lazy" className="size-full object-cover" />
                )}
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
