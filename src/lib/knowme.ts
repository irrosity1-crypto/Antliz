/**
 * How Well Do You Know Me? Ported from Nova's playroom.
 *
 * One of you answers about yourself; the other guesses what you said; then the
 * answers are revealed side by side. Nova's original family-safe bank is kept
 * as is, and a couple's set (lib/knowme-couple.ts) is added on top.
 */
import { COUPLE_QUESTIONS } from "@/lib/knowme-couple";

export type KnowMeQuestion = {
  /** Stable across edits to the wording — a played match stores this id. */
  id: string;
  /** A noun phrase. See the note above. */
  prompt: string;
  options: readonly [string, string, string, string];
};

const FAMILY_QUESTIONS: readonly KnowMeQuestion[] = [
  // ---- ordinary days ---------------------------------------------------------
  {
    id: "perfect-saturday",
    prompt: "A perfect Saturday",
    options: ["Out of the house by seven", "Cooking something ambitious", "Asleep until noon", "Nobody's plans but mine"],
  },
  {
    id: "first-thing-morning",
    prompt: "The first thing done in the morning",
    options: ["Reach for the phone", "Put the kettle on", "Straight into the shower", "Lie there a while longer"],
  },
  {
    id: "alarm-habit",
    prompt: "The alarm clock relationship",
    options: ["Up before it rings", "One snooze, no more", "Four snoozes, minimum", "No alarm at all"],
  },
  {
    id: "late-night",
    prompt: "Still awake at midnight because of",
    options: ["One more episode", "A conversation worth having", "Work that would not wait", "Nothing, asleep by ten"],
  },
  {
    id: "tidy-style",
    prompt: "The state of the kitchen table",
    options: ["Clear, always", "Tidy once a week", "Organised chaos", "Best not discussed"],
  },
  {
    id: "queue-behaviour",
    prompt: "Waiting in a long queue",
    options: ["Phone straight out", "Chat to a stranger", "Quietly furious", "Leave and come back"],
  },
  {
    id: "shopping-style",
    prompt: "Doing the shopping",
    options: ["A list, followed exactly", "A list, mostly ignored", "No list, pure instinct", "Whatever is nearest the door"],
  },
  {
    id: "sunday-evening",
    prompt: "Sunday evening feels like",
    options: ["A fresh start", "A quiet dread", "The best night of the week", "The same as any other"],
  },

  // ---- food ------------------------------------------------------------------
  {
    id: "last-meal",
    prompt: "The meal never turned down",
    options: ["Whatever mum makes", "Rice and stew", "Something with too much cheese", "Breakfast, at any hour"],
  },
  {
    id: "restaurant-order",
    prompt: "Ordering in a restaurant",
    options: ["The same thing every time", "Whatever is strangest", "Whatever they recommend", "Last to decide, always"],
  },
  {
    id: "cooking-confidence",
    prompt: "In the kitchen",
    options: ["Cooks without a recipe", "Follows it to the gram", "Burns things confidently", "Orders in, happily"],
  },
  {
    id: "sweet-or-salt",
    prompt: "The snack reached for first",
    options: ["Something sweet", "Something salty", "Fruit, genuinely", "Whatever is open"],
  },
  {
    id: "coffee-tea",
    prompt: "The drink the day depends on",
    options: ["Coffee, strong", "Tea, milky", "Neither, ever", "Whatever is going"],
  },
  {
    id: "leftovers",
    prompt: "Last night's leftovers",
    options: ["Breakfast tomorrow", "Straight in the bin", "Forgotten in the fridge", "There are never leftovers"],
  },
  {
    id: "spice-level",
    prompt: "How hot is too hot",
    options: ["No such thing", "Pleasantly warm", "A little goes far", "None, thank you"],
  },
  {
    id: "birthday-cake",
    prompt: "The birthday cake",
    options: ["Chocolate, obviously", "Something with fruit", "Ice cream instead", "Skip the cake entirely"],
  },

  // ---- who they are ----------------------------------------------------------
  {
    id: "fire-grab",
    prompt: "The first thing grabbed in a fire",
    options: ["The photographs", "The laptop", "The nearest person", "Nothing, straight out"],
  },
  {
    id: "argument-style",
    prompt: "In a disagreement",
    options: ["Says it immediately", "Goes quiet and thinks", "Makes a joke of it", "Walks away first"],
  },
  {
    id: "apology-style",
    prompt: "The way an apology arrives",
    options: ["Straight out, in words", "A cup of tea, no words", "A long message later", "It never quite arrives"],
  },
  {
    id: "compliment-response",
    prompt: "On being complimented",
    options: ["Says thank you, means it", "Deflects with a joke", "Argues with it", "Goes visibly shy"],
  },
  {
    id: "crying-at",
    prompt: "Most likely to bring tears",
    options: ["A film, every time", "Music", "Someone else crying", "Almost nothing"],
  },
  {
    id: "secret-talent",
    prompt: "The unexpected talent",
    options: ["Can sing, actually", "Fixes anything", "Remembers every birthday", "Wins every argument"],
  },
  {
    id: "risk-appetite",
    prompt: "Faced with something new",
    options: ["First to try it", "Watches, then joins", "Needs convincing", "Absolutely not"],
  },
  {
    id: "phone-photos",
    prompt: "The camera roll is mostly",
    options: ["The children", "Food", "Screenshots", "Accidental pictures of the floor"],
  },
  {
    id: "lateness",
    prompt: "Arriving somewhere",
    options: ["Twenty minutes early", "Exactly on time", "Fashionably late", "So late it is a personality"],
  },
  {
    id: "gift-giving",
    prompt: "Choosing a present",
    options: ["Planned months ahead", "Thoughtful, bought late", "Always the same thing", "A gift card, honestly"],
  },
  {
    id: "handwriting",
    prompt: "Their handwriting",
    options: ["Beautiful", "Legible, just", "Only they can read it", "Types everything instead"],
  },
  {
    id: "singing-in-car",
    prompt: "Music in the car",
    options: ["Sings every word", "Hums along", "Silence, please", "Whatever the children want"],
  },
  {
    id: "keeping-secrets",
    prompt: "Told a secret",
    options: ["Takes it to the grave", "Tells exactly one person", "Forgets it was a secret", "Never gets told secrets"],
  },

  // ---- the family ------------------------------------------------------------
  {
    id: "family-role",
    prompt: "Their role in the family",
    options: ["The organiser", "The peacemaker", "The one who makes everyone laugh", "The one who quietly pays"],
  },
  {
    id: "phone-call-length",
    prompt: "A phone call home lasts",
    options: ["Two minutes", "Twenty minutes", "Until the battery dies", "They text instead"],
  },
  {
    id: "advice-source",
    prompt: "Who gets called when something goes wrong",
    options: ["Mum", "A sibling", "The oldest friend", "Nobody, sorts it alone"],
  },
  {
    id: "family-gathering",
    prompt: "At a family gathering",
    options: ["In the kitchen, helping", "Holding the smallest child", "Telling the same story again", "Outside, getting air"],
  },
  {
    id: "childhood-trouble",
    prompt: "As a child, in trouble for",
    options: ["Talking too much", "Wandering off", "Answering back", "Nothing, the good one"],
  },
  {
    id: "school-subject",
    prompt: "The subject they were actually good at",
    options: ["Maths", "English", "Science", "Break time"],
  },
  {
    id: "first-job",
    prompt: "How they felt about their first job",
    options: ["Loved it", "Hated every minute", "It paid, that is all", "Still doing it"],
  },
  {
    id: "inherited-trait",
    prompt: "The thing inherited from a parent",
    options: ["The temper", "The laugh", "The stubbornness", "The way they cook"],
  },
  {
    id: "child-hope",
    prompt: "What the little one should get from them",
    options: ["The sense of humour", "The stubbornness", "The kindness", "None of it, honestly"],
  },
  {
    id: "nickname",
    prompt: "The nickname that stuck",
    options: ["A shortened name", "Something from childhood", "Something embarrassing", "There isn't one"],
  },

  // ---- the world -------------------------------------------------------------
  {
    id: "dream-trip",
    prompt: "The trip that keeps coming up",
    options: ["Somewhere with a beach", "A city, on foot", "Back home", "Nowhere, home is fine"],
  },
  {
    id: "travel-packing",
    prompt: "Packing for a trip",
    options: ["Done a week early", "The night before", "The morning of, panicking", "Never packs enough"],
  },
  {
    id: "window-or-aisle",
    prompt: "On a long journey",
    options: ["Window, always", "Aisle, always", "Wherever is free", "Driving, not sitting"],
  },
  {
    id: "weather-preference",
    prompt: "The best weather",
    options: ["Hot, no clouds", "Cool and grey", "Rain, from indoors", "Anything with snow"],
  },
  {
    id: "weekend-away",
    prompt: "A weekend away means",
    options: ["A plan for every hour", "No plan at all", "Wherever the food is", "Staying in bed elsewhere"],
  },
  {
    id: "animal-person",
    prompt: "Given a house and no rules",
    options: ["A dog", "A cat", "Something unusual", "No animals, thank you"],
  },
  {
    id: "windfall",
    prompt: "First thing done with a sudden windfall",
    options: ["Tell everyone", "Tell nobody", "Buy a house for someone else", "Put it all away quietly"],
  },
  {
    id: "superpower",
    prompt: "The superpower they would pick",
    options: ["Flying", "Reading minds", "Stopping time", "Never needing sleep"],
  },
  {
    id: "time-travel",
    prompt: "Given one trip through time",
    options: ["Back to childhood", "Back one year", "Fifty years forward", "Stay right here"],
  },
  {
    id: "desert-island",
    prompt: "One thing on a desert island",
    options: ["Music", "Books", "A camera", "Somebody to talk to"],
  },

  // ---- small things ----------------------------------------------------------
  {
    id: "phone-battery",
    prompt: "The phone battery, most evenings",
    options: ["Always charged", "Hovering near ten", "Dead since lunchtime", "Who knows"],
  },
  {
    id: "unread-messages",
    prompt: "The unread messages",
    options: ["Zero, always", "A handful", "Hundreds", "Notifications off entirely"],
  },
  {
    id: "socks",
    prompt: "The sock situation",
    options: ["Matched and folded", "Matched, eventually", "Never matched", "Barefoot at home"],
  },
  {
    id: "tv-habit",
    prompt: "Watching something",
    options: ["One episode, then bed", "The whole season tonight", "Asleep in twenty minutes", "Second screen the whole time"],
  },
  {
    id: "book-finishing",
    prompt: "A book that is not gripping",
    options: ["Finished out of duty", "Abandoned without guilt", "Still open on page thirty", "Never started one"],
  },
  {
    id: "music-taste",
    prompt: "What is actually playing",
    options: ["The same album for years", "Whatever is new", "Something from childhood", "Podcasts, not music"],
  },
  {
    id: "dancing",
    prompt: "At a wedding",
    options: ["First on the floor", "After some persuasion", "Holding the drinks", "Left before the dancing"],
  },
  {
    id: "photographs-of-self",
    prompt: "Being photographed",
    options: ["Happily", "Only if warned", "Actively avoids it", "Takes the picture instead"],
  },
  {
    id: "voice-notes",
    prompt: "Voice notes",
    options: ["Sends long ones", "Sends none, ever", "Listens at double speed", "Never listens at all"],
  },
  {
    id: "instructions",
    prompt: "Something that needs assembling",
    options: ["Reads the instructions first", "Instructions as a last resort", "Asks someone else", "Pays someone else"],
  },
  {
    id: "plants",
    prompt: "House plants",
    options: ["Thriving", "Surviving", "All dead", "None, on principle"],
  },
  {
    id: "shoes-indoors",
    prompt: "Shoes in the house",
    options: ["Never", "Always", "Depends who is watching", "Slippers, immediately"],
  },

  // ---- looking back ----------------------------------------------------------
  {
    id: "proudest-of",
    prompt: "The thing they are quietly proudest of",
    options: ["Something they built", "Someone they raised", "A hard thing they finished", "Getting through a bad year"],
  },
  {
    id: "best-decision",
    prompt: "The best decision they ever made",
    options: ["Moving somewhere new", "Leaving something behind", "Saying yes to someone", "Staying put"],
  },
  {
    id: "advice-to-younger",
    prompt: "What they would tell their younger self",
    options: ["Relax, it works out", "Say it sooner", "Work less", "Nothing, let them find out"],
  },
  {
    id: "remembered-for",
    prompt: "What they would want said about them",
    options: ["They were kind", "They were funny", "They never gave up", "They showed up"],
  },
  {
    id: "childhood-smell",
    prompt: "The smell that means childhood",
    options: ["Something cooking", "Rain on hot ground", "A particular soap", "Old books"],
  },
  {
    id: "song-of-a-year",
    prompt: "A song that brings a whole year back",
    options: ["Something from school", "A wedding song", "Something a parent played", "No such song"],
  },
  {
    id: "kept-object",
    prompt: "The thing kept that should have gone",
    options: ["A letter", "A ticket stub", "Old clothes", "Everything, honestly"],
  },
  {
    id: "learned-late",
    prompt: "The thing learned embarrassingly late",
    options: ["To swim", "To drive", "To cook", "To say no"],
  },
];

export const KNOW_ME_QUESTIONS: readonly KnowMeQuestion[] = [...FAMILY_QUESTIONS, ...COUPLE_QUESTIONS];

/** The questions in one match. Eight is about four minutes and one sitting. */
export const KNOW_ME_ROUND_SIZE = 8;

export const KNOW_ME_BY_ID: ReadonlyMap<string, KnowMeQuestion> = new Map(
  KNOW_ME_QUESTIONS.map((q) => [q.id, q]),
);

/**
 * A hand of questions, dealt once and frozen into the match.
 *
 * Dealt on the server at creation so both players meet exactly the same eight —
 * a guess made against a different question than the one that was answered
 * would not be wrong, it would be meaningless.
 */
export function dealKnowMe(count = KNOW_ME_ROUND_SIZE): KnowMeQuestion[] {
  const pool = [...KNOW_ME_QUESTIONS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, Math.max(0, Math.min(count, pool.length)));
}

/**
 * What the score means, said out loud.
 *
 * Deliberately kind at the bottom. Someone who scored two out of eight guessing
 * their brother has just learned six things about him, which is a better evening
 * than getting them all right.
 */
export function knowMeVerdict(score: number, total: number): string {
  if (total <= 0) return "Nothing to score.";
  const ratio = score / total;
  if (ratio === 1) return "Every single one. Are you the same person?";
  if (ratio >= 0.75) return "You know them properly.";
  if (ratio >= 0.5) return "More right than wrong.";
  if (ratio >= 0.25) return "Some surprises in there.";
  return "Several new things about someone you have known for years.";
}
