export const CATEGORIES = {
  date: { label: "Date night", emoji: "\u{1F377}" },
  food: { label: "Food & drinks", emoji: "\u{1F37D}️" },
  movie: { label: "Movie / show", emoji: "\u{1F3AC}" },
  shopping: { label: "Shopping", emoji: "\u{1F6CD}️" },
  trip: { label: "Trip", emoji: "✈️" },
  anniversary: { label: "Anniversary", emoji: "\u{1F48D}" },
  birthday: { label: "Birthday", emoji: "\u{1F382}" },
  church: { label: "Church", emoji: "⛪" },
  sport: { label: "Sport & fitness", emoji: "⚽" },
  study: { label: "Study / work", emoji: "\u{1F4DA}" },
  chill: { label: "Chill at home", emoji: "\u{1F6CB}️" },
  event: { label: "Event / party", emoji: "\u{1F389}" },
  other: { label: "Other", emoji: "\u{1F4CC}" },
} as const;

export type Category = keyof typeof CATEGORIES;

export function categoryOf(key: string) {
  return CATEGORIES[key as Category] ?? CATEGORIES.other;
}

/**
 * Guess a category from what the plan is called, so "buy clothes on Sunday"
 * becomes Shopping instead of a wine glass. Checked in order; first match wins.
 */
const KEYWORDS: [Category, RegExp][] = [
  ["anniversary", /anniversar/i],
  ["birthday", /birthday|bday|b-day/i],
  ["shopping", /shop|buy|clothes|dress|shoes|mall|market|groceries|outfit|store/i],
  ["church", /church|mass|service|bible|prayer|worship/i],
  ["movie", /movie|cinema|film|netflix|series|show|theatre|theater/i],
  ["trip", /trip|travel|flight|holiday|vacation|getaway|road ?trip|visit .* (city|town|country)|beach/i],
  ["sport", /gym|run|jog|football|soccer|match|game day|workout|swim|hike|walk/i],
  ["study", /study|exam|class|lecture|assignment|work|meeting|library|project/i],
  ["food", /dinner|lunch|breakfast|brunch|eat|restaurant|food|cook|café|cafe|drinks|pizza|jollof/i],
  ["event", /party|concert|wedding|festival|event|show|club/i],
  ["chill", /chill|relax|stay in|home|sleepover|lazy/i],
  ["date", /date|romantic|surprise/i],
];

export function guessCategory(title: string): Category | null {
  for (const [cat, re] of KEYWORDS) if (re.test(title)) return cat;
  return null;
}

export function whenLabel(startsAt: Date, allDay: boolean) {
  const date = startsAt.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  return allDay ? date : `${date} · ${startsAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
}

export function countdownParts(to: Date) {
  const ms = Math.max(0, to.getTime() - Date.now());
  return {
    days: Math.floor(ms / 86_400_000),
    hours: Math.floor((ms % 86_400_000) / 3_600_000),
    minutes: Math.floor((ms % 3_600_000) / 60_000),
    seconds: Math.floor((ms % 60_000) / 1000),
    done: ms === 0,
  };
}
