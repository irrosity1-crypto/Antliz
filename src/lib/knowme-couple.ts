import type { KnowMeQuestion } from "@/lib/knowme";

/**
 * The couple's set for How Well Do You Know Me. Same rule as Nova's: prompts
 * are noun phrases so one string works for "pick yours" and "what did they
 * pick?", and every option is something a person might genuinely choose.
 */
export const COUPLE_QUESTIONS: readonly KnowMeQuestion[] = [
  { id: "c-love-language", prompt: "The love language that matters most", options: ["Words of affirmation", "Quality time", "Physical touch", "Gifts and surprises"] },
  { id: "c-perfect-date", prompt: "The perfect date night", options: ["Fancy dinner out", "Movie night at home", "Something adventurous", "A long walk and talk"] },
  { id: "c-after-fight", prompt: "What's needed after an argument", options: ["Talk it out straight away", "Some space first", "A long hug", "Food, then talking"] },
  { id: "c-first-impression", prompt: "The first impression of you", options: ["Too good to be true", "Shy but sweet", "Funny and loud", "Mysterious"] },
  { id: "c-cuddle", prompt: "The favourite way to cuddle", options: ["Big spoon", "Little spoon", "Head on your chest", "Holding hands is enough"] },
  { id: "c-gift", prompt: "The gift that would mean the most", options: ["A handwritten letter", "A surprise trip", "Something to wear", "A day planned around me"] },
  { id: "c-jealous", prompt: "What makes them a little jealous", options: ["Your phone getting attention", "Your ex coming up", "Someone flirting with you", "Honestly, nothing"] },
  { id: "c-pda", prompt: "The feeling about public affection", options: ["Love it, all of it", "Holding hands only", "Save it for home", "Depends on the mood"] },
  { id: "c-dream-trip", prompt: "The dream trip together", options: ["Beach and islands", "A big world city", "Safari and nature", "Road trip, no plan"] },
  { id: "c-pet-name", prompt: "The favourite thing to be called", options: ["Baby", "Love", "My name, said softly", "Something silly only we know"] },
  { id: "c-morning-text", prompt: "The ideal good-morning text", options: ["A sweet paragraph", "A selfie", "A voice note", "Just a heart emoji"] },
  { id: "c-sick-day", prompt: "On a sick day, what's wanted", options: ["Soup and medicine delivered", "Company on the couch", "To be left alone", "Lots of check-in texts"] },
  { id: "c-cook", prompt: "The dish they'd cook to impress you", options: ["Jollof", "Pasta", "Something grilled", "They'd order in, be honest"] },
  { id: "c-surprise", prompt: "The reaction to a big surprise", options: ["Happy tears", "Screams and jumps", "Quiet and overwhelmed", "Suspicious at first"] },
  { id: "c-weekend", prompt: "The ideal weekend together", options: ["Out with friends", "Just us at home", "A short trip somewhere", "Errands, then rest"] },
  { id: "c-movie-genre", prompt: "The date-night movie genre", options: ["Romance", "Comedy", "Horror", "Action"] },
  { id: "c-kids", prompt: "The number of kids imagined", options: ["None", "One or two", "Three or four", "As many as God gives"] },
  { id: "c-home", prompt: "The dream home", options: ["City apartment", "House with a garden", "Beach house", "Somewhere abroad"] },
  { id: "c-texting", prompt: "The texting style", options: ["Long paragraphs", "Lots of short texts", "Voice notes", "Memes and stickers"] },
  { id: "c-apology", prompt: "The best way to say sorry", options: ["Say it properly, face to face", "A thoughtful gesture", "A letter or long text", "Make them laugh"] },
  { id: "c-anniversary", prompt: "The ideal anniversary", options: ["Fancy dinner", "A weekend away", "Something we made ourselves", "Recreating our first date"] },
  { id: "c-turn-on", prompt: "The thing that's most attractive", options: ["Confidence", "Kindness", "Humour", "The way you look at them"] },
  { id: "c-night", prompt: "The perfect end to the night", options: ["Talking till late", "Cuddling into sleep", "A movie in bed", "Something spicier"] },
  { id: "c-stress", prompt: "What helps most when stressed", options: ["Being listened to", "Being distracted", "Being held", "A plan to fix it"] },
  { id: "c-wedding", prompt: "The dream wedding", options: ["Big and traditional", "Small and intimate", "Destination wedding", "Courthouse and party"] },
  { id: "c-music", prompt: "The music that's always playing", options: ["Afrobeats", "R&B", "Gospel", "Hip-hop"] },
  { id: "c-holiday-role", prompt: "On holiday, they're the one who", options: ["Plans everything", "Takes all the photos", "Finds the food", "Just goes with it"] },
  { id: "c-love-said", prompt: "The first one to say 'I love you'", options: ["Me", "You", "We said it together", "Still arguing about it"] },
  { id: "c-miss", prompt: "What's missed most when apart", options: ["Your voice", "Your hugs", "Your laugh", "Just having you near"] },
  { id: "c-forever", prompt: "The one thing they'd never give up for love", options: ["Their faith", "Their family", "Their dreams", "Their friends"] },
];
