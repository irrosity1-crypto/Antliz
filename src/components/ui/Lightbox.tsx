"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, X } from "lucide-react";

export type LightboxItem = { url: string; mime: string; caption?: string | null };

/** Full-screen viewer for photos and videos: swipe, arrows, Escape, download. */
export function Lightbox({ items, index, onClose, download = true }: { items: LightboxItem[]; index: number; onClose: () => void; download?: boolean }) {
  const [i, setI] = useState(index);
  const [touchX, setTouchX] = useState<number | null>(null);
  const item = items[i];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setI((n) => Math.min(items.length - 1, n + 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [items.length, onClose]);

  if (!item) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="ll-fade fixed inset-0 z-[80] flex flex-col bg-black/95 text-white"
      onTouchStart={(e) => setTouchX(e.touches[0]!.clientX)}
      onTouchEnd={(e) => {
        if (touchX === null) return;
        const dx = e.changedTouches[0]!.clientX - touchX;
        if (dx < -50) setI((n) => Math.min(items.length - 1, n + 1));
        if (dx > 50) setI((n) => Math.max(0, n - 1));
        setTouchX(null);
      }}
    >
      <div className="flex items-center justify-between p-3 pt-safe">
        <button type="button" onClick={onClose} aria-label="Close" className="grid size-11 place-items-center rounded-full bg-white/10"><X /></button>
        <span className="text-body-sm opacity-70">{i + 1} / {items.length}</span>
        {download ? (
          <a href={item.url} download aria-label="Download" className="grid size-11 place-items-center rounded-full bg-white/10"><Download size={20} /></a>
        ) : <span className="size-11" />}
      </div>
      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-2">
        {item.mime.startsWith("video/") ? (
          <video key={item.url} src={item.url} controls autoPlay playsInline className="max-h-full max-w-full rounded-lg" />
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img key={item.url} src={item.url} alt={item.caption ?? ""} className="ll-fade max-h-full max-w-full rounded-lg object-contain" />
        )}
        {i > 0 && (
          <button type="button" aria-label="Previous" onClick={() => setI(i - 1)} className="absolute left-2 hidden size-11 place-items-center rounded-full bg-white/10 md:grid"><ChevronLeft /></button>
        )}
        {i < items.length - 1 && (
          <button type="button" aria-label="Next" onClick={() => setI(i + 1)} className="absolute right-2 hidden size-11 place-items-center rounded-full bg-white/10 md:grid"><ChevronRight /></button>
        )}
      </div>
      {item.caption && <p className="p-4 pb-safe text-center text-body-md">{item.caption}</p>}
      <div className="h-6 pb-safe" />
    </div>
  );
}
