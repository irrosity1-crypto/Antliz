"use client";

import { useEffect, type ReactNode } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Named for a screen reader; the sheet has no visible title of its own. */
  label: string;
  children: ReactNode;
};

// Something raised from the bottom edge, where the thumb is. Escape closes it,
// the page behind it stops scrolling while it is up, and it rises from the edge
// it was summoned from rather than appearing in place.
export function Sheet({ open, onClose, label, children }: Props) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[65]" role="dialog" aria-modal="true" aria-label={label}>
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="ll-fade absolute inset-0 bg-[var(--ll-overlay)] backdrop-blur-sm"
      />
      <div className="absolute inset-x-0 bottom-0 flex justify-center px-5 pb-safe">
        {/* Capped and scrollable: a sheet's content is not always short — a
            person's bio or a long list of actions would otherwise be clipped
            by the rounded corners with no way to reach the rest of it. */}
        <div className="ll-rise mb-28 max-h-[75dvh] w-full max-w-sm overflow-y-auto overscroll-contain rounded-3xl bg-surface p-2 shadow-lg md:mb-8">
          {children}
        </div>
      </div>
    </div>
  );
}
