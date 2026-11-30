"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { Lightbox } from "@/components/ui/Lightbox";
import type { MediaRef } from "@/lib/types";

export function MemoryPhotos({ media }: { media: MediaRef[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <div className={"grid gap-1.5 " + (media.length === 1 ? "" : media.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
        {media.slice(0, 6).map((m, i) => (
          <button data-photo key={m.id} type="button" onClick={() => setOpen(i)} className={"relative overflow-hidden rounded-2xl bg-surface-elevated " + (media.length === 1 ? "aspect-[4/3]" : "aspect-square")}>
            {m.mime.startsWith("video/") ? (
              <>
                <video src={`${m.url}#t=0.1`} muted playsInline preload="metadata" className="size-full object-cover" />
                <Play size={18} className="absolute left-2 top-2 text-white drop-shadow" />
              </>
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={m.url} alt="" loading="lazy" className="size-full object-cover" />
            )}
            {i === 5 && media.length > 6 && <span className="absolute inset-0 grid place-items-center bg-black/45 text-headline-md text-white">+{media.length - 6}</span>}
          </button>
        ))}
      </div>
      {open !== null && <Lightbox items={media.map((m) => ({ url: m.url, mime: m.mime }))} index={open} onClose={() => setOpen(null)} />}
    </>
  );
}
