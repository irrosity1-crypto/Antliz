"use client";

/**
 * Haptics, offered where the platform allows.
 *
 * **`navigator.vibrate` has never been supported in Safari on iOS.** On every
 * iPhone in this family each call below is a silent no-op, so the rule is:
 * haptics may accompany an interaction, never carry it. Anything a person needs
 * to notice must also be said in motion or sound, or half the family will
 * simply miss it.
 *
 * Every call is feature-detected rather than optimistic, so a browser without
 * the API throws nothing.
 */

function buzz(pattern: number | number[]): void {
  if (typeof navigator === "undefined") return;
  if (typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Some browsers expose the method and refuse the call; that is fine.
  }
}

export const haptics = {
  /** A control was pressed. */
  tap: () => buzz(12),
  /** Something landed — a card settling, a sheet closing. */
  softThud: () => buzz(24),
  /** A round finished, an answer was right. */
  successTick: () => buzz([12, 50, 18]),
  /** A ceremony: a birth announced, a letter opened, a mission finished. */
  ceremonyRipple: () => buzz([15, 60, 20, 60, 30]),
};
