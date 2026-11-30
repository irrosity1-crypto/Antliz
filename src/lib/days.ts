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

