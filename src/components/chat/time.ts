export function dayLabel(iso: string): string {
  const date = new Date(iso);
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(new Date()) - start(date)) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return date.toLocaleDateString("en-GB", { weekday: "long" });
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    ...(date.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }),
  });
}

export function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/** "online", "typing...", or "last seen today at 14:02", as WhatsApp words it. */
export function presence(lastActiveAt: string | null, typing: boolean): string {
  if (typing) return "typing...";
  if (!lastActiveAt) return "";
  const ago = Date.now() - new Date(lastActiveAt).getTime();
  if (ago < 45_000) return "online";
  const day = dayLabel(lastActiveAt).toLowerCase();
  return `last seen ${day === "today" || day === "yesterday" ? day : `on ${dayLabel(lastActiveAt)}`} at ${timeLabel(lastActiveAt)}`;
}

/** Same person within three minutes: tuck the bubble under the one above. */
export function grouped(prev: { authorId: string; createdAt: string } | undefined, cur: { authorId: string; createdAt: string }) {
  return Boolean(prev && prev.authorId === cur.authorId && new Date(cur.createdAt).getTime() - new Date(prev.createdAt).getTime() < 180_000);
}

export function sameDay(a: string, b: string) {
  return new Date(a).toDateString() === new Date(b).toDateString();
}
