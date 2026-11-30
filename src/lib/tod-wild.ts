/**
 * The 😈 Wild truth-or-dare deck: explicit, for two consenting adults.
 *
 * A card is always sent to your partner, so "you" is whoever receives it.
 * {your} is their body, {my} is the sender's, so dares fit both of you:
 * "Stroke your {your}..." reads right whether it goes to her or to him.
 */
export type Who = "her" | "him";

const PART: Record<Who, string> = { her: "pussy", him: "cock" };
const CHEST: Record<Who, string> = { her: "tits", him: "chest" };

// ─── Truths ──────────────────────────────────────────────────────────────────

const TRUTHS = [
  "What's your all-time favourite sex position, and what exactly makes it the best?",
  "Describe, step by step, the best orgasm I've ever given you.",
  "What's the dirtiest thing you've ever thought about doing to me?",
  "When did you last touch yourself thinking about me? Describe it.",
  "What do you picture when you touch yourself?",
  "What's your favourite thing to do to my {my}?",
  "What's your favourite thing I do to your {your}?",
  "How do you like to be touched when you're close to cumming?",
  "Fast and hard or slow and deep? Be specific.",
  "Where's the riskiest place you've wanted to fuck me?",
  "What's the filthiest word you want me to call you in bed?",
  "Spit or swallow, and do you actually like it?",
  "What's your favourite part of going down on me?",
  "Describe exactly how you want me to go down on you.",
  "What's one thing you want to try in bed that you've been too shy to ask for?",
  "Have you ever faked it with me? Be honest.",
  "How many times a week would you have sex with me if there were no limits?",
  "What's the longest you've ever wanted sex to last with me?",
  "What porn category do you secretly watch the most?",
  "Have you ever watched porn and imagined it was us? What was happening?",
  "What's your wildest sexual fantasy, in full detail?",
  "What's the hottest sex we've ever had, and why was it so good?",
  "Which part of my body do you think about the most when I'm not there?",
  "Would you ever let me film us? What would you want the camera to see?",
  "Do you like it when I take control or when you do? Why?",
  "What's one thing I did in bed that surprised you in the best way?",
  "Would you rather have me tie you up, or tie me up? What happens next?",
  "Blindfold on you or on me? Tell me what you'd do.",
  "What's your favourite way for me to wake you up sexually?",
  "Describe your perfect quickie: where, when, how.",
  "What's the most turned on you've ever been in public because of me?",
  "Which outfit of mine do you most want to rip off?",
  "What sound do I make in bed that drives you the craziest?",
  "Where on your body do you most want my tongue right now?",
  "Do you prefer my mouth or my hands? On what?",
  "Morning sex, shower sex, or sex in the middle of the night?",
  "What's one position we haven't tried that you want to try this week?",
  "What toy would you want us to buy first?",
  "Have you ever thought about using a toy on me? Which one?",
  "How do you want me to talk dirty to you? Give me an example.",
  "What's the dirtiest text you've ever wanted to send me but didn't?",
  "What's the naughtiest thing you've done that I don't know about?",
  "Have you ever touched yourself during a call with me?",
  "Rough sex: how rough is too rough for you?",
  "Hair pulling, spanking, choking: which ones are a yes, a maybe, or a no?",
  "Where do you most want me to cum?",
  "Have you ever wanted to have sex somewhere we could get caught? Where?",
  "What's the best blowjob or oral you've ever had from me? Describe it.",
  "What do you want me to do with my fingers next time?",
  "Do you like being teased for a long time, or do you want it straight away?",
  "What's the longest you'd let me edge you?",
  "If I said 'do anything you want to me tonight', what would you do first?",
  "Which of my moans is your favourite?",
  "What's your favourite thing about my {my}?",
  "What do you love most about your own body during sex?",
  "Would you want to try sex in a car with me? Where would we park?",
  "Have you ever had a sex dream about me? Tell me every detail.",
  "What's one thing you want me to beg you for?",
  "What do you want me to say right before I make you cum?",
  "Lights on, lights off, or mirror? Why?",
  "Ever thought about role-play with me? What characters?",
  "Teacher and student, boss and assistant, or strangers at a bar?",
  "What's one rule you'd want for a whole night where you're in charge?",
  "Which is hotter: me undressing you slowly, or tearing your clothes off?",
  "Do you want me to be louder in bed?",
  "What's the most times you've wanted to cum in one night?",
  "Where's the best place I've ever kissed you, below the waist?",
  "What would you want me to do to you in the shower?",
  "If we had a hotel room for one night, describe the night.",
  "How long can you go without sex before you start thinking about me nonstop?",
  "What's your biggest turn-off in bed that I should never do?",
  "What's your secret turn-on that would surprise me?",
  "Do you like dirty pictures more, or dirty voice notes?",
  "What do you want me to send you in the vault tonight?",
  "Would you ever want to have sex outside? Where exactly?",
  "Sixty-nine: love it, hate it, or want more of it?",
  "On top or underneath? Explain why.",
  "Would you rather make me cum with your mouth or your hands?",
  "What's one thing you want me to do while you're on your knees?",
  "What's one thing you want to do while I'm on my knees?",
  "Do you think about my {my} during the day? When?",
  "What's the hottest thing I've ever said to you in bed?",
  "If you could replay one of our nights, which one and why?",
  "How do you want me to touch your {your} next time? Explain it like a lesson.",
  "What makes you wet or hard the fastest when you think about me?",
  "What's your favourite position for cumming?",
  "Do you like it when I use my teeth? Where?",
  "What's one thing that always makes you want to drag me to bed?",
  "Have you ever wanted to have sex with me while we're on the phone with someone else?",
  "Ever wanted to try anal? Giving, receiving, or neither?",
  "Would you ever try a sex game with rules and punishments?",
  "What's your favourite thing to do right after sex?",
  "Is there something you want more of in foreplay?",
  "What's the dirtiest place on your body you want me to kiss?",
  "Do you want me to be more dominant or more submissive with you?",
  "What would you do if I showed up at your door naked under a coat?",
  "How do you want me to undress you, piece by piece?",
  "Tell me the first time you got turned on thinking about me.",
  "What's one sexy thing you've never told anyone you like?",
  "Do you like watching me touch myself? What do you want to see?",
  "Would you want to watch porn together? What kind?",
  "What do you want to hear me moan?",
  "What part of my body do you want to bite?",
  "Ever wanted to sneak a quickie at a party? Whose house?",
  "What's your ideal number of rounds in one night?",
  "Is there a toy you'd want me to use on you while you're on the phone with me?",
  "Which of your body parts do you want me to pay more attention to?",
  "What's one filthy thing you want written on a note for me to read later?",
  "If you could only have sex in one position for a month, which one?",
  "What do you think about when you're about to cum?",
];

// "This or that" positions and places make lots of quick truths.
const POSITIONS = [
  "missionary", "doggy style", "cowgirl", "reverse cowgirl", "spooning", "standing against the wall", "on the edge of the bed",
  "69", "legs on my shoulders", "lotus", "face down, ass up", "in the shower", "on the kitchen counter", "bent over the couch", "on a chair",
];
const PLACES = [
  "in the car", "in the shower", "on the kitchen counter", "in a hotel lift", "on a beach at night", "in a changing room", "on the balcony",
  "in a cinema", "on the stairs", "in a hot tub", "on the floor in front of a mirror", "in a tent", "in a pool", "on the dining table",
  "at a party in someone's bathroom", "in the back seat on a road trip", "on the washing machine", "in a hammock",
];
const SPOTS = ["your neck", "your inner thighs", "your {your}", "your {chest}", "your lower back", "your ears", "your stomach", "your ass", "your lips", "behind your knees"];

function truthTemplates(): string[] {
  const out: string[] = [];
  for (let i = 0; i < POSITIONS.length; i++)
    for (let j = i + 1; j < POSITIONS.length; j += 3) out.push(`${cap(POSITIONS[i]!)} or ${POSITIONS[j]}? Which one tonight, and why?`);
  for (const p of PLACES) out.push(`Would you fuck me ${p}? Tell me exactly how it would go.`);
  for (let i = 0; i < SPOTS.length; i++)
    for (let j = i + 1; j < SPOTS.length; j += 2) out.push(`Where do you want my tongue first: ${SPOTS[i]} or ${SPOTS[j]}?`);
  for (const p of POSITIONS) out.push(`Rate ${p} with me from 1 to 10, and tell me how to make it a 10.`);
  return out;
}

// ─── Dares ───────────────────────────────────────────────────────────────────

const DARES_ANY = [
  "Stroke your {your} slowly for 60 seconds and send it as a vault video 🔒",
  "Touch yourself for 2 minutes while sending me voice notes of how it feels.",
  "Send a vault photo of your {your} right now 🔒",
  "Send a vault video of you getting yourself close, then stop. Don't finish until I say so 🔒",
  "Video call me and touch yourself until I say stop.",
  "Edge yourself three times today and report back after each one.",
  "Send me a voice note moaning my name like I'm inside you.",
  "Strip completely, one piece at a time, on a vault video 🔒",
  "Send me a vault photo of your ass 🔒",
  "Send a vault photo of your favourite part of your body, naked 🔒",
  "Describe in a voice note exactly how you'd ride me, or how you'd take me, tonight.",
  "Tell me in detail how you want to be fucked next time.",
  "Send me a vault video of you licking your lips and telling me what you want to suck 🔒",
  "No underwear for the rest of the day. Send proof to the vault 🔒",
  "Touch yourself under the covers tonight and text me every 30 seconds.",
  "Write the filthiest text you can, and send it to me.",
  "Send a vault photo in the position you want me to take you in 🔒",
  "Lie on the bed, spread your legs, and send me a vault photo 🔒",
  "Send me a vault video of you saying 'fuck me' in your sexiest voice 🔒",
  "Make yourself cum and send me a voice note of the moment it happens.",
  "Next time we're alone: you're on your knees for the first five minutes.",
  "Next time we're alone, I choose the position, no complaints.",
  "Next time we're alone, you have to undress me using only your mouth.",
  "Tonight, you're not allowed to touch me until I beg.",
  "Tie my hands next time with something of yours. Tell me what you'll use.",
  "Choose a toy for us to order today and send me the link.",
  "Send a vault video of you playing with your {chest} 🔒",
  "Send a vault photo of you wet from the shower 🔒",
  "Take a mirror selfie in nothing but your underwear and send it to the vault 🔒",
  "Send a vault video teasing yourself through your underwear for 20 seconds 🔒",
  "Spend 5 minutes on a call telling me what you'd do to my {my}.",
  "Send me a voice note describing the taste of me.",
  "Next time, I get to blindfold you for twenty minutes.",
  "Pick a spot in the house we've never had sex. That's the next one.",
  "Next time we're together, we do it with the lights on and you keep eye contact.",
  "Send a vault video of you slowly pulling your underwear down 🔒",
  "Count down from 10 in a voice note while touching yourself.",
  "Tell me the exact position you want to cum in tonight, and how.",
  "Send me a vault photo of where you want me to cum 🔒",
  "Write down three filthy commands for me and send them. I'll follow them next time.",
  "Send a vault video of you sucking your finger slowly while looking into the camera 🔒",
  "Wear something of mine to bed tonight and nothing else. Vault photo 🔒",
  "Next time we kiss, your hands go straight between my legs.",
  "Spank yourself once on video and tell me how many you want from me 🔒",
  "Send me a vault photo from the angle I'd see you if I were on top of you 🔒",
  "Video call me naked for at least one minute.",
  "Read me the dirtiest line from something you've read, in a voice note.",
  "Send a vault video of you rubbing your {your} through your clothes 🔒",
  "Touch yourself with your eyes closed, picturing me, and tell me what I was doing.",
  "Next time, you have to go down on me until I cum, no stopping.",
  "Next round: 69. No excuses.",
  "Let me pick a position for tonight from a list you write.",
  "Send me a voice note of you breathing heavily for 15 seconds.",
  "Send a vault photo of you biting your lip, naked from the waist up 🔒",
  "Tonight you have to ask for everything you want, out loud.",
  "Wake me up tomorrow with your mouth.",
  "Send me a vault video of you in the shower, letting the water run over your body 🔒",
  "Pick a safe word and a punishment for breaking a rule tonight.",
  "Finger yourself or stroke yourself on video call for one minute.",
  "Send me a step-by-step plan for making me cum.",
  "Send 3 vault photos: dressed, half-dressed, nothing 🔒",
  "Next time, you're in charge for 20 minutes. Tell me your first three orders.",
];

const DARES_HER = [
  "Rub your clit in slow circles for 60 seconds and send it as a vault video 🔒",
  "Send a vault photo of your pussy, legs spread 🔒",
  "Send a vault video of you fingering yourself for 30 seconds 🔒",
  "Play with your nipples on a vault video until they're hard 🔒",
  "Send a vault photo of your tits 🔒",
  "Send a vault photo of your wet fingers 🔒",
  "Get on all fours on the bed and send a vault photo from behind 🔒",
  "Send a vault video of you touching your pussy while saying my name 🔒",
  "Squeeze your tits together for a vault photo 🔒",
  "Take your bra off without taking your top off, on video 🔒",
  "Ride a pillow for 30 seconds and send it to the vault 🔒",
  "Send a vault video bouncing on the bed in just your underwear 🔒",
  "Send me a vault photo of your ass in a thong 🔒",
  "Spread your pussy open for a vault photo 🔒",
  "Next time, sit on my face until you cum.",
  "Next time, ride me reverse cowgirl and don't stop until I cum.",
  "Next time, you're on your knees sucking me with your hands behind your back.",
  "Touch yourself until you're dripping, then send a vault photo of your fingers 🔒",
  "Wear only a shirt of mine with no bra and send a vault photo 🔒",
  "Rub your clit through your panties for 30 seconds on a vault video 🔒",
  "Lie back, legs up, and send me a vault photo of the view I'd have 🔒",
  "Send a vault video of you moaning while you rub yourself 🔒",
  "Use a toy (or your fingers) on video call until I say stop.",
];

const DARES_HIM = [
  "Stroke your dick slowly from base to tip for 60 seconds and send it as a vault video 🔒",
  "Send a vault photo of your hard cock 🔒",
  "Send a vault video of you stroking yourself while saying my name 🔒",
  "Get yourself hard thinking about me, then send a vault photo 🔒",
  "Send a vault photo of your cock in your hand 🔒",
  "Send a vault video of you edging yourself, stopping right before you cum 🔒",
  "Send a vault photo of you shirtless in just your boxers, bulge and all 🔒",
  "Send a vault video of you cumming 🔒",
  "Send a vault photo of your ass 🔒",
  "Next time, go down on me until I cum twice.",
  "Next time, take me from behind and pull my hair (gently).",
  "Next time, pin my hands above my head and take your time.",
  "Next time, eat me out while I'm sitting on the edge of the bed.",
  "Stroke yourself through your boxers for 30 seconds on a vault video 🔒",
  "Send a vault video of your hand moving slowly up and down your cock while you moan 🔒",
  "Lie back and send me a vault photo of the view I'd have riding you 🔒",
  "Send a vault photo of where you want me to sit 🔒",
  "Video call me and stroke yourself until I say stop.",
  "Send a vault video of you flexing naked 🔒",
  "Lick your fingers and tell me in a voice note exactly what you'd do with your tongue.",
  "Send a vault video of you getting hard while you watch one of my photos 🔒",
];

function dareTemplates(who: Who): string[] {
  const out: string[] = [];
  for (const s of [30, 60, 120, 180]) out.push(`Touch your {your} for ${s} seconds on a video call with me, eyes on the camera.`);
  for (const p of POSITIONS) out.push(`Show me in a vault photo how you want to be in ${p} 🔒`);
  for (const p of PLACES.slice(0, 10)) out.push(`Promise in a voice note that we'll fuck ${p}, and tell me how it'll start.`);
  for (const s of SPOTS) out.push(`Next time we're alone, kiss and lick ${s.replace("your", "my")} for a full minute.`);
  if (who === "her") for (const n of [1, 2, 3]) out.push(`Make yourself cum ${n === 1 ? "once" : n + " times"} today thinking of me, and text me after each one.`);
  else for (const n of [1, 2]) out.push(`Make yourself cum ${n === 1 ? "once" : "twice"} today thinking of me, and text me after.`);
  return out;
}

// ─── Building the deck for whoever receives the card ─────────────────────────

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const other = (w: Who): Who => (w === "her" ? "him" : "her");

function fill(text: string, to: Who): string {
  return text.replaceAll("{your}", PART[to]).replaceAll("{my}", PART[other(to)]).replaceAll("{chest}", CHEST[to]);
}

export function wildDeck(to: Who): { truth: string[]; dare: string[] } {
  const truth = [...TRUTHS, ...truthTemplates()].map((t) => fill(t, to));
  const dare = [...DARES_ANY, ...(to === "her" ? DARES_HER : DARES_HIM), ...dareTemplates(to)].map((t) => fill(t, to));
  return { truth: [...new Set(truth)], dare: [...new Set(dare)] };
}
