"use client";

import { api } from "@/lib/api";

export type CallKind = "audio" | "video";

export type CallDto = {
  id: string;
  kind: CallKind;
  status: "ringing" | "active" | "ended" | "declined" | "missed";
  incoming: boolean;
  offer: string | null;
  answer: string | null;
  createdAt: string;
  answeredAt: string | null;
  callerName?: string;
};

/** Ask the call manager (mounted once in the app shell) to place a call. */
export function startCall(kind: CallKind) {
  window.dispatchEvent(new CustomEvent<CallKind>("az:call", { detail: kind }));
}

export async function fetchIceServers(): Promise<RTCIceServer[]> {
  try {
    const res = await api<{ iceServers: RTCIceServer[] }>("/calls/ice");
    return res.iceServers;
  } catch {
    return [{ urls: "stun:stun.l.google.com:19302" }];
  }
}

export function getMedia(kind: CallKind, facingMode: "user" | "environment" = "user") {
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    video: kind === "video" ? { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } } : false,
  });
}

/**
 * Wait until the browser has gathered its network candidates, so a single
 * offer or answer carries everything. That is what lets the signalling be two
 * database rows instead of a socket. Capped, because a slow relay should not
 * hold the call hostage: whatever has been gathered by then is usually enough.
 */
export function gatherComplete(pc: RTCPeerConnection, timeoutMs = 3000): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      pc.removeEventListener("icegatheringstatechange", check);
      window.clearTimeout(timer);
      resolve();
    };
    const check = () => pc.iceGatheringState === "complete" && done();
    const timer = window.setTimeout(done, timeoutMs);
    pc.addEventListener("icegatheringstatechange", check);
  });
}

/** Ringing and ringback tones, synthesised so there is no audio file to load. */
export function createTone(kind: "ring" | "ringback") {
  let ctx: AudioContext | null = null;
  let timer: number | undefined;
  function beep() {
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = kind === "ring" ? [880, 660] : [440];
    freqs.forEach((f, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.frequency.value = f;
      osc.connect(gain);
      gain.connect(ctx!.destination);
      const start = now + i * 0.25;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(kind === "ring" ? 0.18 : 0.08, start + 0.02);
      gain.gain.linearRampToValueAtTime(0, start + (kind === "ring" ? 0.22 : 0.9));
      osc.start(start);
      osc.stop(start + 1);
    });
    if (kind === "ring" && "vibrate" in navigator) navigator.vibrate?.([400, 200, 400]);
  }
  return {
    start() {
      try {
        ctx = new AudioContext();
        void ctx.resume();
      } catch {
        ctx = null;
      }
      beep();
      timer = window.setInterval(beep, kind === "ring" ? 1800 : 3000);
    },
    stop() {
      window.clearInterval(timer);
      if ("vibrate" in navigator) navigator.vibrate?.(0);
      void ctx?.close().catch(() => {});
      ctx = null;
    },
  };
}
