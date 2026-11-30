/**
 * Where a chat message came from, when it wasn't typed in the chat itself.
 * Games post into the chat with a client key like "via:lovedice:...", and the
 * bubble shows the matching label, so you always know what you're looking at.
 */
export const CHAT_SOURCES = {
  truthordare: "🔥 Truth or Dare",
  lovedice: "🎲 Love Dice",
  lovewheel: "🎡 Love Wheel",
  games: "🎮 Games",
} as const;

export type ChatSource = keyof typeof CHAT_SOURCES;

export function sourceOfKey(clientKey: string): string | null {
  if (clientKey.startsWith("via:")) {
    const source = clientKey.split(":")[1] as ChatSource;
    return CHAT_SOURCES[source] ?? CHAT_SOURCES.games;
  }
  // Older posts from before the labels existed.
  if (clientKey.startsWith("tod-")) return CHAT_SOURCES.truthordare;
  if (clientKey.startsWith("game-")) return CHAT_SOURCES.games;
  return null;
}

export const viaKey = (source: ChatSource) => `via:${source}:${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

/** How a message with no words is described in a reply quote or notification. */
export function mediaLabel(mimes: string[]): string {
  const first = mimes[0] ?? "";
  if (first.startsWith("audio/")) return "🎤 Voice note";
  if (first.startsWith("video/")) return "🎥 Video";
  return mimes.length > 1 ? `📷 ${mimes.length} photos` : "📷 Photo";
}
