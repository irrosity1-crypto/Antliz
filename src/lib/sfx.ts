"use client";

/**
 * Love Gems sound effects and music, synthesised live with WebAudio: no audio
 * files to download, and every sound is our own (not borrowed from any game).
 *
 * Browsers only allow audio after a tap, so the context is created lazily on
 * the first sound, which always follows a tap. Mute settings are remembered on
 * the device.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

const read = (k: string, d: boolean) => {
  try {
    const v = localStorage.getItem(k);
    return v === null ? d : v === "1";
  } catch {
    return d;
  }
};
const write = (k: string, v: boolean) => {
  try { localStorage.setItem(k, v ? "1" : "0"); } catch { /* private mode */ }
};

export const soundPrefs = {
  get sfx() { return read("az-sfx", true); },
  set sfx(v: boolean) { write("az-sfx", v); },
  get music() { return read("az-music", false); },
  set music(v: boolean) { write("az-music", v); if (!v) stopMusic(); },
};

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    try {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

type Tone = { f: number; to?: number; t?: number; dur: number; type?: OscillatorType; vol?: number };

function tone({ f, to, t = 0, dur, type = "sine", vol = 0.25 }: Tone, music = false) {
  if (music ? !soundPrefs.music : !soundPrefs.sfx) return;
  const a = audio();
  if (!a || !master) return;
  const start = a.currentTime + t;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f, start);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, start + dur);
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(vol, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

function noise(dur: number, vol = 0.12, t = 0) {
  if (!soundPrefs.sfx) return;
  const a = audio();
  if (!a || !master) return;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = a.createBufferSource();
  const filter = a.createBiquadFilter();
  const g = a.createGain();
  src.buffer = buf;
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(800, a.currentTime + t);
  filter.frequency.exponentialRampToValueAtTime(3000, a.currentTime + t + dur);
  g.gain.value = vol;
  src.connect(filter);
  filter.connect(g);
  g.connect(master);
  src.start(a.currentTime + t);
}

// A major pentatonic scale: any run of these notes sounds sweet together.
const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0];

export const sfx = {
  /** Gems sliding past each other. */
  swap() { noise(0.12, 0.08); tone({ f: 420, to: 620, dur: 0.12, type: "triangle", vol: 0.08 }); },
  /** A match clearing. Each cascade in a combo sounds one note higher. */
  pop(combo: number) {
    const f = SCALE[Math.min(combo, SCALE.length - 1)]!;
    tone({ f, dur: 0.18, type: "triangle", vol: 0.22 });
    tone({ f: f * 2, dur: 0.12, type: "sine", vol: 0.08, t: 0.02 });
  },
  /** A striped gem going off down its line. */
  zap() { tone({ f: 1400, to: 200, dur: 0.35, type: "sawtooth", vol: 0.08 }); noise(0.3, 0.1); },
  /** A rainbow gem clearing a whole colour. */
  sparkle() { [0, 2, 4, 5, 7, 9].forEach((n, i) => tone({ f: SCALE[n % SCALE.length]! * 1.5, dur: 0.25, t: i * 0.05, vol: 0.12 })); },
  /** New gems landing. */
  drop() { tone({ f: 300, to: 180, dur: 0.08, type: "sine", vol: 0.06 }); },
  /** A swap that makes no match. */
  invalid() { tone({ f: 180, dur: 0.12, type: "square", vol: 0.06 }); tone({ f: 150, dur: 0.14, type: "square", vol: 0.06, t: 0.1 }); },
  /** Level complete: a little fanfare. */
  win() { [0, 2, 4, 5].forEach((n, i) => tone({ f: SCALE[n]!, dur: 0.3, t: i * 0.14, type: "triangle", vol: 0.25 })); tone({ f: SCALE[7]!, dur: 0.7, t: 0.6, type: "triangle", vol: 0.3 }); },
  /** Star earned on the results screen. */
  star(i: number) { tone({ f: SCALE[4 + i]!, dur: 0.35, type: "sine", vol: 0.25 }); },
  /** Out of moves. */
  lose() { [392, 349.23, 329.63, 261.63].forEach((f, i) => tone({ f, dur: 0.4, t: i * 0.22, type: "triangle", vol: 0.18 })); },
  /** Bonus points for leftover moves. */
  bonus() { for (let i = 0; i < 6; i++) tone({ f: SCALE[i]! * 1.25, dur: 0.1, t: i * 0.06, vol: 0.12 }); },
};

// ─── Background music: a gentle, endless pentatonic loop ─────────────────────

let musicTimer: number | undefined;

export function startMusic() {
  if (!soundPrefs.music || musicTimer !== undefined || typeof window === "undefined") return;
  const melody = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 5, 7, 5, 4, 2];
  const bass = [130.81, 130.81, 174.61, 196.0];
  let step = 0;
  const play = () => {
    const n = melody[step % melody.length]!;
    tone({ f: SCALE[n]! / 2, dur: 0.32, type: "triangle", vol: 0.05 }, true);
    if (step % 4 === 0) tone({ f: bass[(step / 4) % bass.length]!, dur: 1.1, type: "sine", vol: 0.06 }, true);
    step++;
  };
  play();
  musicTimer = window.setInterval(play, 300);
}

export function stopMusic() {
  window.clearInterval(musicTimer);
  musicTimer = undefined;
}
