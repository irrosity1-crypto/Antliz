"use client";

import { useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

function fmt(s: number) {
  if (!Number.isFinite(s)) return "0:00";
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

export function AudioNote({ src }: { src: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  return (
    <span className="flex w-56 items-center gap-3">
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime / (e.currentTarget.duration || 1))}
        onEnded={() => { setPlaying(false); setProgress(0); }}
      />
      <button
        type="button"
        aria-label={playing ? "Pause" : "Play"}
        onClick={(e) => {
          e.stopPropagation();
          const a = audio.current!;
          if (a.paused) { void a.play(); setPlaying(true); } else { a.pause(); setPlaying(false); }
        }}
        className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-on-accent"
      >
        {playing ? <Pause size={16} /> : <Play size={16} className="translate-x-px" />}
      </button>
      <span className="relative h-1 flex-1 rounded-full bg-black/10">
        <span className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${progress * 100}%` }} />
      </span>
      <span className="text-label-sm text-ink-muted tabular-nums">{fmt(playing ? progress * duration : duration)}</span>
    </span>
  );
}
