"use client";

import { useState } from "react";
import { Copy, Images, Pencil, Plus, Reply, Trash2 } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { EmojiPicker } from "@/components/chat/EmojiPicker";
import { QUICK_REACTIONS } from "@/lib/emoji";

export type Action = { label: string; icon: "reply" | "copy" | "edit" | "delete" | "gallery"; danger?: boolean; run: () => void };

const ICONS = { reply: Reply, copy: Copy, edit: Pencil, delete: Trash2, gallery: Images };

export function ActionSheet({ open, onClose, onReact, myReaction, actions }: {
  open: boolean;
  onClose: () => void;
  onReact?: (emoji: string) => void;
  myReaction?: string;
  actions: Action[];
}) {
  const [more, setMore] = useState(false);
  const close = () => { setMore(false); onClose(); };
  return (
    <Sheet open={open} onClose={close} label="Message actions">
      {onReact && (
        more ? (
          <EmojiPicker onPick={(e) => { onReact(e); close(); }} />
        ) : (
          <div className="az-emoji flex items-center justify-between gap-1 rounded-full bg-surface-low p-1.5 text-2xl">
            {QUICK_REACTIONS.map((e) => (
              <button key={e} type="button" onClick={() => { onReact(e); close(); }} className={"grid size-11 place-items-center rounded-full transition-transform active:scale-90 " + (myReaction === e ? "bg-accent-tint" : "")}>
                {e}
              </button>
            ))}
            <button type="button" aria-label="More reactions" onClick={() => setMore(true)} className="grid size-11 place-items-center rounded-full bg-surface text-ink-muted"><Plus size={20} /></button>
          </div>
        )
      )}
      <div className="mt-1 flex flex-col">
        {actions.map((a) => {
          const Icon = ICONS[a.icon];
          return (
            <button key={a.label} type="button" onClick={() => { a.run(); close(); }} className={"flex items-center gap-4 rounded-2xl px-4 py-3.5 text-left text-body-lg hover:bg-surface-low " + (a.danger ? "text-error" : "text-ink")}>
              <Icon size={20} /> {a.label}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
