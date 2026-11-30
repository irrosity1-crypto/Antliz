// Shared game state shapes and the tic-tac-toe rules, used by server and client.

export type KnowMeState = {
  subjectId: string;
  questionIds: string[];
  answers: number[] | null;
  guesses: number[] | null;
};

export type Mark = "" | "x" | "o";

export type TicTacToeState = {
  x: string;
  o: string;
  /** Board side and how many in a row win. Older games have neither: 3 and 3. */
  size?: number;
  win?: number;
  board: Mark[];
  turn: string;
  winner: "x" | "o" | "draw" | null;
  line: number[] | null;
};

/** Tic-tac-toe modes, unlocked by playing: classic up to a 6×6 board, 5 in a row. */
export const TTT_MODES = [
  { size: 3, win: 3, label: "Classic 3×3" },
  { size: 4, win: 4, label: "4×4 · four in a row" },
  { size: 5, win: 4, label: "5×5 · four in a row" },
  { size: 6, win: 5, label: "6×6 · five in a row" },
] as const;

/** Games played together before the next board unlocks. */
export const TTT_GAMES_PER_MODE = 3;

export function judge(board: Mark[], size = 3, win = 3): { winner: TicTacToeState["winner"]; line: number[] | null } {
  const at = (r: number, c: number) => board[r * size + c];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const m = at(r, c);
      if (!m) continue;
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]] as const) {
        const line: number[] = [];
        for (let k = 0; k < win; k++) {
          const rr = r + dr * k;
          const cc = c + dc * k;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size || at(rr, cc) !== m) break;
          line.push(rr * size + cc);
        }
        if (line.length === win) return { winner: m as "x" | "o", line };
      }
    }
  }
  return board.every(Boolean) ? { winner: "draw", line: null } : { winner: null, line: null };
}

/**
 * A duel: one of you finishes a level, the other plays the very same level
 * (same seed, same board) and the better score wins.
 */
export type DuelGame = "gems" | "memory" | "emojiquiz";
export type DuelState = {
  game: DuelGame;
  level: number;
  seed: number;
  challengerId: string;
  scores: Record<string, number>;
};
/** Memory is scored in moves, so lower wins there; everything else higher wins. */
export const LOWER_WINS: Record<DuelGame, boolean> = { gems: false, memory: true, emojiquiz: false };

/** This or That: both answer the same pairs, then see how often you matched. */
export type ThisOrThatState = {
  pairs: [string, string][];
  picks: Record<string, number[]>;
};

export const THIS_OR_THAT_LOVE: [string, string][] = [
  ["Say it first", "Wait for them"], ["Long kisses", "Many short kisses"], ["Love notes", "Surprise gifts"], ["Slow dance", "Wild dance"],
  ["Morning cuddles", "Night cuddles"], ["Hold hands", "Arm around me"], ["Pet names", "Real names"], ["Anniversary trip", "Anniversary dinner"],
  ["Matching tattoos", "Matching rings"], ["Dream wedding abroad", "Wedding at home"], ["Fight then hug", "Hug then talk"], ["Jealous a little", "Never jealous"],
  ["Couple photos", "Candid photos of me"], ["Breakfast in bed", "Midnight snack together"], ["Big romantic gesture", "Small daily gestures"],
  ["Text all day", "Call at night"], ["Cook for you", "Be cooked for"], ["Love song", "Love letter"], ["First date again", "Brand-new date"],
  ["Forehead kisses", "Hand kisses"], ["Share a dessert", "Two desserts"], ["Sleep on the left", "Sleep on the right"], ["Spoon", "Be spooned"],
  ["PDA", "Private only"], ["Say I love you daily", "Show it daily"],
];

export const THIS_OR_THAT_SPICY: [string, string][] = [
  ["Lights on", "Candles only"], ["Morning", "Midnight"], ["Slow", "Spontaneous"], ["Take the lead", "Be led"],
  ["Lingerie", "Nothing at all"], ["Massage first", "Straight to kisses"], ["Bedroom", "Somewhere new"], ["Whispers", "Eye contact"],
  ["Tease all day", "Surprise at night"], ["Shower together", "Bath together"], ["Neck kisses", "Ear kisses"], ["Playful", "Passionate"],
  ["Music on", "Silence"], ["Hotel night", "Home night"], ["Quickie", "All night"], ["Bold texts", "Sweet texts"],
  ["Blindfold", "Watch everything"], ["Role-play", "Just us"], ["Outfit reveal", "Outfit removal"], ["Cuddle after", "Shower after"],
];

export const THIS_OR_THAT_DEEP: [string, string][] = [
  ["Be right", "Be happy"], ["Big dreams", "Peaceful life"], ["Money", "Time"], ["Honest and hard", "Kind and gentle"],
  ["Know the future", "Change the past"], ["Many friends", "A few close ones"], ["Fame", "Privacy"], ["Adventure", "Stability"],
  ["Forgive easily", "Remember everything"], ["Heart", "Head"], ["Talk it out", "Sleep on it"], ["Plan the future", "Live in the moment"],
  ["Career first", "Family first"], ["Stay in one place", "Move every few years"], ["Save for later", "Enjoy it now"],
];

export const THIS_OR_THAT: [string, string][] = [
  ["Sunrise", "Sunset"], ["Beach", "Mountains"], ["Netflix", "Night out"], ["Texts", "Calls"], ["Sweet", "Savoury"],
  ["Cats", "Dogs"], ["Morning person", "Night owl"], ["Jollof", "Waakye"], ["Big wedding", "Small wedding"], ["Rain", "Sunshine"],
  ["Hugs", "Kisses"], ["Plan everything", "Go with the flow"], ["City", "Countryside"], ["Coffee", "Tea"], ["Movies", "Series"],
  ["Dancing", "Singing"], ["Cook at home", "Eat out"], ["Summer", "Rainy season"], ["Love letters", "Voice notes"], ["Early date", "Late date"],
  ["Breakfast in bed", "Dinner by candlelight"], ["Road trip", "Flight"], ["Comedy", "Horror"], ["Pizza", "Burger"], ["Shoes off", "Socks on"],
  ["Gym together", "Walk together"], ["Surprise gifts", "Gifts you asked for"], ["Big family", "Small family"], ["Afrobeats", "R&B"], ["Chocolate", "Ice cream"],
  ["Cuddle", "Space to sleep"], ["Selfies", "Candid photos"], ["Saving", "Spending"], ["Holiday abroad", "Staycation"], ["Spicy food", "Mild food"],
  ["Lights on", "Lights off"], ["Slow kisses", "Quick kisses"], ["Matching outfits", "Never matching"], ["Pets", "Plants"], ["House", "Apartment"],
];

/** Level n of This or That: which pools it draws from. New pools unlock every 3 rounds. */
export function thisOrThatPool(level: number): [string, string][] {
  const tier = Math.min(4, 1 + Math.floor((level - 1) / 3));
  return [
    ...THIS_OR_THAT,
    ...(tier >= 2 ? THIS_OR_THAT_LOVE : []),
    ...(tier >= 3 ? THIS_OR_THAT_SPICY : []),
    ...(tier >= 4 ? THIS_OR_THAT_DEEP : []),
  ];
}
export const THIS_OR_THAT_TIERS = ["Everyday", "Love", "Spicy 🔥", "Deep 🌙"];

/** Know Me level n: rounds get longer; 60% right is a pass. */
export const knowMeCount = (level: number) => Math.min(8 + Math.floor((level - 1) / 2), 15);

export type GameDto = {
  id: string;
  kind: "knowme" | "tictactoe" | "thisorthat" | "duel";
  createdById: string;
  status: "open" | "done";
  state: KnowMeState | TicTacToeState | ThisOrThatState | DuelState;
  updatedAt: string;
};
