"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw, RotateCcw, SendHorizontal, X } from "lucide-react";
import { haptics } from "@/motion/haptics";

const HOLD_MS = 300;
const MAX_VIDEO_S = 60;

/**
 * The in-app camera, like WhatsApp's: tap for a photo, hold for a video. It
 * films straight into the page, so nothing it takes ever lands in the phone's
 * own gallery; the only copy is the one you send.
 */
export function CameraSheet({ onClose, onCapture }: { onClose: () => void; onCapture: (file: File) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const holdTimer = useRef<number | undefined>(undefined);
  const tick = useRef<number | undefined>(undefined);
  const [facing, setFacing] = useState<"user" | "environment">("environment");
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [taken, setTaken] = useState<{ file: File; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stopStream = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);

  useEffect(() => {
    if (taken) return;
    let cancelled = false;
    setError(null);
    (async () => {
      const constraints = { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } };
      let s: MediaStream;
      try {
        s = await navigator.mediaDevices.getUserMedia({ video: constraints, audio: true });
      } catch {
        // No microphone permission: photos and silent videos still work.
        try { s = await navigator.mediaDevices.getUserMedia({ video: constraints }); } catch {
          if (!cancelled) setError("Camera access was blocked. Allow it in your browser settings.");
          return;
        }
      }
      if (cancelled) return s.getTracks().forEach((t) => t.stop());
      stream.current = s;
      if (video.current) video.current.srcObject = s;
    })();
    return () => { cancelled = true; stopStream(); };
  }, [facing, taken, stopStream]);

  useEffect(() => () => {
    window.clearTimeout(holdTimer.current);
    window.clearInterval(tick.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  useEffect(() => () => { if (taken) URL.revokeObjectURL(taken.url); }, [taken]);

  useEffect(() => {
    if (recording && seconds >= MAX_VIDEO_S) stopVideo();
  });

  function photo() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    haptics.tap();
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    const ctx = canvas.getContext("2d")!;
    // Selfies come out the way you saw them on screen.
    if (facing === "user") { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(v, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" });
      setTaken({ file, url: URL.createObjectURL(file) });
    }, "image/jpeg", 0.9);
  }

  function startVideo() {
    const s = stream.current;
    if (!s || typeof MediaRecorder === "undefined") return;
    const type = ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(s, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 2_500_000 });
    chunks.current = [];
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    r.onstop = () => {
      const base = (r.mimeType || "video/webm").split(";")[0]!;
      const blob = new Blob(chunks.current, { type: base });
      if (!blob.size) return;
      const file = new File([blob], `camera-${Date.now()}.${base === "video/mp4" ? "mp4" : "webm"}`, { type: base });
      setTaken({ file, url: URL.createObjectURL(file) });
    };
    r.start(250);
    recorder.current = r;
    haptics.ceremonyRipple();
    setSeconds(0);
    setRecording(true);
    tick.current = window.setInterval(() => setSeconds((n) => n + 1), 1000);
  }

  function stopVideo() {
    window.clearInterval(tick.current);
    setRecording(false);
    if (recorder.current?.state === "recording") recorder.current.stop();
    recorder.current = null;
  }

  function down() {
    holdTimer.current = window.setTimeout(() => { holdTimer.current = undefined; startVideo(); }, HOLD_MS);
  }

  function up() {
    if (holdTimer.current !== undefined) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = undefined;
      photo();
    } else if (recording) {
      stopVideo();
    }
  }

  function close() {
    stopVideo();
    stopStream();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <div className="flex items-center justify-between p-3 pt-safe">
        <button type="button" aria-label="Close camera" onClick={close} className="grid size-11 place-items-center rounded-full bg-white/15"><X size={22} /></button>
        {recording && (
          <span className="flex items-center gap-2 rounded-full bg-black/50 px-3 py-1 text-label-lg tabular-nums">
            <span className="size-2.5 animate-pulse rounded-full bg-error" />
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
          </span>
        )}
        <span className="size-11" />
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        {taken ? (
          taken.file.type.startsWith("video/") ? (
            <video src={taken.url} autoPlay loop playsInline controls className="max-h-full max-w-full" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={taken.url} alt="" className="max-h-full max-w-full object-contain" />
          )
        ) : error ? (
          <p className="max-w-xs px-6 text-center text-body-md">{error}</p>
        ) : (
          <video
            ref={video}
            autoPlay
            playsInline
            muted
            className={`h-full w-full object-cover ${facing === "user" ? "-scale-x-100" : ""}`}
          />
        )}
      </div>

      <div className="flex items-center justify-around px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5">
        {taken ? (
          <>
            <button type="button" onClick={() => setTaken(null)} className="flex items-center gap-2 rounded-full bg-white/15 px-5 py-3 text-label-lg">
              <RotateCcw size={18} /> Retake
            </button>
            <button
              type="button"
              aria-label="Send"
              onClick={() => { const f = taken.file; stopStream(); onCapture(f); onClose(); }}
              className="grid size-16 place-items-center rounded-full bg-gradient-to-tr from-accent to-accent-bright text-on-accent shadow-lg"
            >
              <SendHorizontal size={24} />
            </button>
          </>
        ) : (
          <>
            <span className="size-12" />
            <button
              type="button"
              aria-label="Tap for a photo, hold for a video"
              disabled={Boolean(error)}
              onPointerDown={down}
              onPointerUp={up}
              onPointerLeave={() => { if (recording) stopVideo(); }}
              onContextMenu={(e) => e.preventDefault()}
              className={`grid size-20 touch-none select-none place-items-center rounded-full border-4 border-white transition-transform ${recording ? "scale-110" : "active:scale-95"}`}
            >
              <span className={`rounded-full transition-all ${recording ? "size-8 rounded-lg bg-error" : "size-16 bg-white"}`} />
            </button>
            <button
              type="button"
              aria-label="Switch camera"
              disabled={recording}
              onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}
              className="grid size-12 place-items-center rounded-full bg-white/15 disabled:opacity-40"
            >
              <RefreshCw size={22} />
            </button>
          </>
        )}
      </div>
      {!taken && !error && <p className="pb-4 text-center text-body-sm opacity-70">Tap for a photo · hold for a video</p>}
    </div>
  );
}
