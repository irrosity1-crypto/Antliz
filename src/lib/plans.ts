export const CATEGORIES = {
  date: { label: "Date night", emoji: "\u{1F377}" },
  trip: { label: "Trip", emoji: "✈️" },
  anniversary: { label: "Anniversary", emoji: "\u{1F48D}" },
  birthday: { label: "Birthday", emoji: "\u{1F382}" },
  event: { label: "Event", emoji: "\u{1F389}" },
  other: { label: "Other", emoji: "\u{1F4CC}" },
} as const;

export type Category = keyof typeof CATEGORIES;

export function categoryOf(key: string) {
  return CATEGORIES[key as Category] ?? CATEGORIES.other;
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
