// Calendar helpers. "Today" means today where the two of you live, not on the
// server (Vercel runs in UTC), so the daily question flips at your midnight.

const TZ = process.env.APP_TIMEZONE || process.env.NEXT_PUBLIC_APP_TIMEZONE || "Africa/Accra";

/** YYYY-MM-DD in the couple's timezone. */
export function todayKey(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

const DAY = 86_400_000;

function utcDay(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y!, m! - 1, d!);
}

/** Whole days from `since` to today, counting the first day as day 1. */
export function daysTogether(since: Date): number {
  return Math.floor((utcDay(todayKey()) - utcDay(since.toISOString().slice(0, 10))) / DAY) + 1;
}

/** The next anniversary of `since` (today counts), and how many days away. */
export function nextAnniversary(since: Date): { date: Date; inDays: number; years: number } {
  const today = utcDay(todayKey());
  const s = new Date(since);
  const year = new Date(today).getUTCFullYear();
  let date = Date.UTC(year, s.getUTCMonth(), s.getUTCDate());
  if (date < today) date = Date.UTC(year + 1, s.getUTCMonth(), s.getUTCDate());
  return { date: new Date(date), inDays: Math.round((date - today) / DAY), years: new Date(date).getUTCFullYear() - s.getUTCFullYear() };
}

export const QUESTIONS = [
  "What's a small thing I do that makes you feel loved?",
  "What was your very first impression of me?",
  "If we could teleport anywhere tonight, where would we go?",
  "What's a song that reminds you of us?",
  "What's your favourite memory of us so far?",
  "What's something you've never told me?",
  "Which three words describe us as a couple?",
  "What's a date you'd love us to go on this month?",
  "What do you think we'll be doing in five years?",
  "What's something I'm better at than I think?",
  "When did you first realise you liked me?",
  "What's your love language, honestly?",
  "What's a habit of mine you secretly find cute?",
  "If our relationship were a movie, what would it be called?",
  "What's one thing on your bucket list you want us to do together?",
  "What's the best gift you've ever received?",
  "What's a food we have to try together?",
  "What makes you feel safest with me?",
  "What's a moment you were really proud of me?",
  "If you could relive one day with me, which one?",
  "What's your idea of a perfect lazy Sunday together?",
  "What's something you want to learn together?",
  "What's the funniest thing that's happened to us?",
  "How can I support you better this week?",
  "What's a dream you haven't said out loud yet?",
  "What's your favourite photo of us, and why?",
  "Which of our inside jokes is your favourite?",
  "What do you miss most when we're apart?",
  "What's one thing you'd change about how we fight?",
  "What's the most romantic thing you can imagine?",
  "If we had a pet, what would we name it?",
  "What's a tradition you want us to start?",
  "What do you love about the way I love you?",
  "Where should our next trip be?",
  "What's one word for how you feel about us today?",
  "What's something that always makes you smile about me?",
  "What were you most nervous about when we started dating?",
  "What would our perfect home look like?",
  "What's a compliment you'd love to hear more often?",
  "What scene from our life would you put in a frame?",
  "Morning cuddles or late-night talks?",
  "What's a challenge we've grown through together?",
  "What's something new you'd like to try in our relationship?",
  "What's one promise you want to make me today?",
  "What's your favourite thing about our conversations?",
  "If you could give past-me one piece of advice, what would it be?",
  "What's the sweetest message I've ever sent you?",
  "What's your secret wish for our future?",
  "What do you think our song should be?",
  "What would you write in a letter to us in 10 years?",
] as const;

export function questionFor(key: string): string {
  const index = Math.floor(utcDay(key) / DAY) % QUESTIONS.length;
  return QUESTIONS[index]!;
}
