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
  board: Mark[];
  turn: string;
  winner: "x" | "o" | "draw" | null;
  line: number[] | null;
};

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

export function judge(board: Mark[]): { winner: TicTacToeState["winner"]; line: number[] | null } {
  for (const line of LINES) {
    const [a, b, c] = line as [number, number, number];
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return { winner: board[a] as "x" | "o", line };
  }
  return board.every(Boolean) ? { winner: "draw", line: null } : { winner: null, line: null };
}

/** This or That: both answer the same pairs, then see how often you matched. */
export type ThisOrThatState = {
  pairs: [string, string][];
  picks: Record<string, number[]>;
};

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

export type GameDto = {
  id: string;
  kind: "knowme" | "tictactoe" | "thisorthat";
  createdById: string;
  status: "open" | "done";
  state: KnowMeState | TicTacToeState | ThisOrThatState;
  updatedAt: string;
};
