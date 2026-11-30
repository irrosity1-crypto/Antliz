/** Every game, for the hub and the [slug] route. */
export const GAMES = [
  { slug: "gems", emoji: "💎", title: "Love Gems", blurb: "Match 3, endless levels. Swap, combo, collect.", tag: "Levels · duels", tone: "from-flame-500 to-amber-400" },
  { slug: "knowme", emoji: "🤔", title: "How well do you know me?", blurb: "Answer about yourself, they guess.", tag: "Two-player · levels", tone: "from-flame-500 to-flame-400" },
  { slug: "thisorthat", emoji: "⚡", title: "This or That", blurb: "10 quick choices. How alike are you?", tag: "Two-player · levels", tone: "from-nebula-500 to-nebula-400" },
  { slug: "tictactoe", emoji: "❌", title: "Tic-tac-toe", blurb: "Live, phone to phone. Bigger boards unlock.", tag: "Two-player · levels", tone: "from-amber-600 to-amber-400" },
  { slug: "truthordare", emoji: "🔥", title: "Truth or Dare", blurb: "Draw a card, send it to each other.", tag: "Send to chat · levels", tone: "from-flame-600 to-flame-400" },
  { slug: "lovedice", emoji: "🎲", title: "Love Dice", blurb: "Roll an action, a spot and a how.", tag: "Send to chat · levels", tone: "from-flame-500 to-nebula-400" },
  { slug: "lovewheel", emoji: "🎡", title: "Love Wheel", blurb: "Spin for tonight's date or challenge.", tag: "Send to chat · levels", tone: "from-amber-500 to-flame-400" },
  { slug: "memory", emoji: "🧠", title: "Memory Match", blurb: "Flip the pairs. Boards grow every level.", tag: "Levels · duels", tone: "from-nebula-600 to-nebula-400" },
  { slug: "emojiquiz", emoji: "🎬", title: "Emoji Movie Quiz", blurb: "Movies, songs, food, places in emoji.", tag: "Levels · duels", tone: "from-amber-600 to-flame-400" },
] as const;

export type GameSlug = (typeof GAMES)[number]["slug"];
