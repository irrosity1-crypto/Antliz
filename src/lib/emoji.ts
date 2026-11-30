// The picker's emoji, by category. Real Unicode throughout (never images), and
// every surface that shows them names a colour-emoji font, so they render as
// emoji on iPhone, Android and Windows instead of boxes or question marks.

export const EMOJI_GROUPS: { key: string; icon: string; label: string; emoji: string[] }[] = [
  {
    key: "love", icon: "💗", label: "Love",
    emoji: "❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💗 💖 💘 💝 💞 💕 💓 💟 ❣️ 💔 ❤️‍🔥 ❤️‍🩹 💋 😘 😍 🥰 😻 💑 👩‍❤️‍👨 💏 👩‍❤️‍💋‍👨 🌹 💐 🌷 🌸 💌 🫶 🤟 🔥 ✨ 💫 🌙 ⭐ 🌟 🍫 🍓 🍒 🥂 🍾 🎁 💍".split(" "),
  },
  {
    key: "smileys", icon: "😀", label: "Smileys",
    emoji: "😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 🫠 😉 😊 😇 🥹 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🫢 🫣 🤫 🤔 🫡 🤐 🤨 😐 😑 😶 🫥 😏 😒 🙄 😬 😮‍💨 🤥 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🥵 🥶 🥴 😵 😵‍💫 🤯 🤠 🥳 🥸 😎 🤓 🧐 😕 🫤 😟 🙁 ☹️ 😮 😯 😲 😳 🥺 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 👿 💀 ☠️ 💩 🤡 👻 👽 🤖 😺 😸 😹 😼 😽 🙀 😿 😾 🙈 🙉 🙊".split(" "),
  },
  {
    key: "people", icon: "👋", label: "Gestures",
    emoji: "👋 🤚 🖐️ ✋ 🖖 🫱 🫲 👌 🤌 🤏 ✌️ 🤞 🫰 🤘 🤙 👈 👉 👆 👇 ☝️ 🫵 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 🫶 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 🦵 🦶 👂 👃 🧠 👀 👁️ 👅 👄 🫦 💃 🕺 👯 🧖 🛀 🛌 👫 👭 👬 🤰 👶 🧑‍🍳 🧑‍🎓 🧑‍💻".split(" "),
  },
  {
    key: "nature", icon: "🌸", label: "Nature",
    emoji: "🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🐦 🐤 🦋 🐝 🐞 🐢 🐍 🐙 🐠 🐬 🐳 🦄 🌵 🌲 🌴 🌱 🌿 🍀 🍁 🍂 🍃 🌺 🌻 🌼 🌞 🌝 🌚 🌈 ☀️ ⛅ 🌧️ ⛈️ 🌩️ ❄️ ☃️ 🌊 💧 🌍".split(" "),
  },
  {
    key: "food", icon: "🍕", label: "Food",
    emoji: "🍏 🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍈 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🥑 🌽 🌶️ 🍞 🥐 🧀 🥚 🍳 🥞 🧇 🥓 🍗 🍖 🌭 🍔 🍟 🍕 🌮 🌯 🥗 🍝 🍜 🍲 🍛 🍣 🍱 🥟 🍤 🍚 🍙 🍦 🍧 🍨 🍩 🍪 🎂 🍰 🧁 🍫 🍬 🍭 🍯 ☕ 🍵 🧋 🥤 🍷 🍸 🍹 🍺 🥂".split(" "),
  },
  {
    key: "activity", icon: "🎉", label: "Fun",
    emoji: "🎉 🎊 🎈 🎁 🎀 🎂 🕯️ 🎄 🎃 🎆 🎇 🧨 ✨ 🎶 🎵 🎤 🎧 🎸 🎹 🎮 🕹️ 🎲 🧩 🎯 🎳 ⚽ 🏀 🏈 ⚾ 🎾 🏐 🏓 🏸 🥊 🏋️ 🧘 🏄 🏊 🚴 🎬 🎨 📸 📷 🎥 📺 📚 ✈️ 🚗 🏖️ 🏝️ 🏔️ 🗼 🗽 🎡 🎢 🏠 🛏️ 🛁".split(" "),
  },
  {
    key: "symbols", icon: "💯", label: "Symbols",
    emoji: "💯 ✅ ☑️ ✔️ ❌ ❎ ❗ ❓ ‼️ ⁉️ 💤 💢 💥 💦 💨 🕳️ 💬 💭 🗯️ 🔔 🔕 📌 📍 🔒 🔓 🔑 🗝️ ♾️ ☮️ ☯️ ♈ ♉ ♊ ♋ ♌ ♍ ♎ ♏ ♐ ♑ ♒ ♓ 🆗 🆒 🆕 🆓 🔝 🔜 ➕ ➖ ✖️ ➗ 🟥 🟧 🟨 🟩 🟦 🟪 ⬛ ⬜".split(" "),
  },
];

/** WhatsApp's quick-reaction row. */
export const QUICK_REACTIONS = ["❤️", "😂", "😮", "😢", "🙏", "🔥"];

const RECENT_KEY = "az-recent-emoji";

export function recentEmoji(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

export function rememberEmoji(e: string) {
  try {
    const next = [e, ...recentEmoji().filter((x) => x !== e)].slice(0, 24);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Private mode: recents just don't persist.
  }
}

/** A message that is only one to three emoji is drawn big, as WhatsApp does. */
export function isJumboEmoji(text: string): boolean {
  const t = text.trim();
  if (!t || t.length > 24) return false;
  const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  const parts = [...seg.segment(t)].map((s) => s.segment).filter((s) => s.trim());
  return parts.length > 0 && parts.length <= 3 && parts.every((p) => /\p{Extended_Pictographic}/u.test(p));
}
