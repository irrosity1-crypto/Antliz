"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { UserAvatar } from "@/components/ui/UserAvatar";

/**
 * A profile picture you can tap to see full size, like WhatsApp.
 * Your own one also offers a way to change it.
 */
export function AvatarView({ name, avatarId, size = 40, mine = false, className = "" }: { name: string; avatarId?: string | null; size?: number; mine?: boolean; className?: string }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`See ${mine ? "your" : name + "'s"} profile picture`} className={"rounded-full " + className}>
        <UserAvatar name={name} avatarId={avatarId} size={size} />
      </button>
      {open &&
        createPortal(
          <div role="dialog" aria-modal="true" aria-label={`${name}'s profile picture`} onClick={() => setOpen(false)} className="az-avatar-in fixed inset-0 z-[80] flex flex-col bg-black/95 text-white">
            <div className="flex items-center gap-3 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="grid size-10 place-items-center rounded-full bg-white/10"><X size={22} /></button>
              <span className="flex-1 truncate text-title-md">{mine ? "You" : name}</span>
              {mine && (
                <Link href="/settings" onClick={(e) => e.stopPropagation()} className="rounded-full bg-white/15 px-4 py-2 text-label-lg">Change</Link>
              )}
            </div>
            <div className="grid flex-1 place-items-center p-4">
              {avatarId ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={`/api/v1/media/${avatarId}`} alt={name} onClick={(e) => e.stopPropagation()} className="max-h-[75dvh] w-full max-w-md rounded-3xl object-contain shadow-2xl" />
              ) : (
                <div onClick={(e) => e.stopPropagation()} className="flex flex-col items-center gap-4">
                  <UserAvatar name={name} size={220} />
                  <p className="text-body-md text-white/70">{mine ? "You haven't set a picture yet." : `${name} hasn't set a picture yet.`}</p>
                  {mine && <Link href="/settings" className="rounded-full bg-white px-5 py-2.5 text-label-lg text-ink">Add a picture</Link>}
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
