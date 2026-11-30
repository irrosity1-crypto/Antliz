"use client";

import { useCallback, useRef, useState } from "react";

/**
 * Voice notes. Safari records audio/mp4, Chrome audio/webm; both play back on
 * both. The blob's type has its codec parameters stripped for upload.
 */
export function useRecorder() {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<number | undefined>(undefined);
  const resolveStop = useRef<((b: Blob | null) => void) | null>(null);

  const start = useCallback(async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const base = (r.mimeType || "audio/webm").split(";")[0]!;
        const blob = new Blob(chunks.current, { type: base });
        resolveStop.current?.(blob.size > 0 ? blob : null);
        resolveStop.current = null;
      };
      r.start(250);
      rec.current = r;
      setSeconds(0);
      setRecording(true);
      timer.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      setError("Microphone access was blocked.");
    }
  }, []);

  const stop = useCallback((keep: boolean): Promise<Blob | null> => {
    window.clearInterval(timer.current);
    setRecording(false);
    const r = rec.current;
    rec.current = null;
    if (!r || r.state === "inactive") return Promise.resolve(null);
    return new Promise((resolve) => {
      resolveStop.current = keep ? resolve : () => resolve(null);
      r.stop();
    });
  }, []);

  return { recording, seconds, error, start, stop };
}
