"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { SendHorizontal, X } from "lucide-react";
import { haptics } from "@/motion/haptics";

/** WhatsApp's view-once mark: a "1" in a dashed circle. */
export function ViewOnceIcon({ on, size = 26 }: { on: boolean; size?: number }) {
  return (
    <span
      style={{ width: size, height: size, fontSize: size * 0.5 }}
      className={
        "grid place-items-center rounded-full border-2 font-bold leading-none transition-colors " +
        (on ? "border-solid border-flame-500 bg-flame-500 text-white" : "border-dashed border-current")
      }
    >
      1
    </span>
  );
}

/** A round "1" toggle that turns view once on or off for what's about to be sent. */
export function ViewOnceToggle({ on, onChange, size = 26 }: { on: boolean; onChange: (on: boolean) => void; size?: number }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? "View once on" : "View once off"}
      onClick={() => { haptics.tap(); onChange(!on); }}
      className="grid size-12 shrink-0 place-items-center rounded-full"
    >
      <ViewOnceIcon on={on} size={size} />
    </button>
  );
}

/**
 * Look at what you're about to send before it goes: the photo, or the video
 * playing. Where view once is offered (the vault), the "1" next to Send
 * decides whether it can be opened only once.
 */
export function MediaPreview({
  files,
  onCancel,
  cancel,
  onSend,
  offerViewOnce,
}: {
  files: File[];
  onCancel: () => void;
  /** Bottom-left button, e.g. Retake. Defaults to none (the top X cancels). */
  cancel?: ReactNode;
  onSend: (viewOnce: boolean) => void;
  offerViewOnce?: boolean;
}) {
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  const [index, setIndex] = useState(0);
  const [viewOnce, setViewOnce] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const current = files[index];
  const src = urls[index];

  function toggle(on: boolean) {
    setViewOnce(on);
    setToast(on ? (files.length > 1 ? "View once: each one can be opened once" : "View once: it can be opened once") : "View once off");
    window.setTimeout(() => setToast(null), 1800);
  }

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black text-white">
      <div className="flex items-center justify-between p-3 pt-safe">
        <button type="button" aria-label="Cancel" onClick={onCancel} className="grid size-11 place-items-center rounded-full bg-white/15"><X size={22} /></button>
        {files.length > 1 && <span className="text-label-lg text-white/70">{index + 1} of {files.length}</span>}
        <span className="size-11" />
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        {current && src && (current.type.startsWith("video/") ? (
          <video key={src} src={src} autoPlay loop playsInline controls className="max-h-full max-w-full" />
        ) : current.type.startsWith("image/") ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" className="max-h-full max-w-full object-contain" />
        ) : (
          <p className="px-6 text-center text-body-md text-white/70">{current.name}</p>
        ))}
        {toast && <div className="ll-rise absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white px-4 py-2 text-body-sm text-dawn-900 shadow-lg">{toast}</div>}
      </div>

      {files.length > 1 && (
        <div className="flex gap-2 overflow-x-auto px-3 pt-3">
          {files.map((f, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Show ${i + 1}`}
              onClick={() => setIndex(i)}
              className={"size-14 shrink-0 overflow-hidden rounded-lg border-2 " + (i === index ? "border-white" : "border-transparent opacity-60")}
            >
              {f.type.startsWith("video/") ? (
                <video src={urls[i]} muted playsInline preload="metadata" className="size-full object-cover" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={urls[i]} alt="" className="size-full object-cover" />
              )}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5">
        {cancel ?? <span className="size-12" />}
        <div className="flex items-center gap-3">
          {offerViewOnce && <ViewOnceToggle on={viewOnce} onChange={toggle} />}
          <button
            type="button"
            aria-label={viewOnce ? "Send as view once" : "Send"}
            onClick={() => onSend(viewOnce)}
            className="grid size-16 place-items-center rounded-full bg-gradient-to-tr from-accent to-accent-bright text-on-accent shadow-lg"
          >
            <SendHorizontal size={24} />
          </button>
        </div>
      </div>
    </div>
  );
}
