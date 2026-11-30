"use client";

import { Play } from "lucide-react";
import { AudioNote } from "@/components/chat/AudioNote";
import type { MediaRef } from "@/lib/types";

/** Photos and videos in a bubble; a voice note gets its own player. */
export function MediaGrid({ media, onOpen }: { media: MediaRef[]; onOpen: (index: number) => void }) {
  const audio = media.filter((m) => m.mime.startsWith("audio/"));
  const visual = media.filter((m) => !m.mime.startsWith("audio/"));
  return (
    <>
      {audio.map((a) => <AudioNote key={a.id} src={a.url} />)}
      {visual.length > 0 && (
        <span className={"grid gap-1 " + (visual.length > 1 ? "grid-cols-2" : "")}>
          {visual.slice(0, 4).map((m, i) => (
            <button
              key={m.id}
              type="button"
              onClick={(e) => { e.stopPropagation(); onOpen(i); }}
              className="relative block overflow-hidden rounded-xl bg-black/5"
              style={visual.length === 1 && m.width && m.height ? { aspectRatio: `${m.width} / ${m.height}`, maxHeight: 360, width: 260 } : { width: visual.length === 1 ? 260 : 128, aspectRatio: "1" }}
            >
              {m.mime.startsWith("video/") ? (
                <>
                  <video src={`${m.url}#t=0.1`} preload="metadata" muted playsInline className="size-full object-cover" />
                  <span className="absolute inset-0 grid place-items-center"><span className="grid size-11 place-items-center rounded-full bg-black/50 text-white"><Play size={20} /></span></span>
                </>
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={m.url} alt="" loading="lazy" className="size-full object-cover" />
              )}
              {i === 3 && visual.length > 4 && (
                <span className="absolute inset-0 grid place-items-center bg-black/50 text-headline-md text-white">+{visual.length - 4}</span>
              )}
            </button>
          ))}
        </span>
      )}
    </>
  );
}
