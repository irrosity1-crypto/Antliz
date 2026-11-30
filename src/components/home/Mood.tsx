"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { haptics } from "@/motion/haptics";

const MOODS = ["🥰", "😊", "😌", "🥱", "😢", "😤", "🤒", "🥺", "🤩", "😴"];

type Person = { name: string; mood: string | null; note: string | null; at: string | null };

function ago(iso: string | null) {
  if (!iso) return "";
  const h = Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000);
  return h < 1 ? "just now" : h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
}

export function Mood({ me, partner }: { me: Person; partner: Person | null }) {
  const [mine, setMine] = useState(me.mood);
  const [note, setNote] = useState("");
  const [picking, setPicking] = useState(false);

  async function pick(m: string) {
    haptics.tap();
    setMine(m);
    setPicking(false);
    await api("/mood", { method: "POST", json: { mood: m, note: note || undefined } }).catch(() => {});
    setNote("");
  }

  return (
    <section className="grid grid-cols-2 gap-3">
      <button type="button" onClick={() => setPicking(!picking)} className="flex flex-col items-start gap-1 rounded-3xl bg-surface p-4 text-left shadow-sm">
        <span className="text-label-md uppercase text-ink-muted">You feel</span>
        <span className="az-emoji text-4xl">{mine ?? "➕"}</span>
        <span className="text-body-sm text-ink-secondary">{mine ? "Tap to change" : "How are you?"}</span>
      </button>
      <div className="flex flex-col items-start gap-1 rounded-3xl bg-nebula-50 p-4 shadow-sm">
        <span className="text-label-md uppercase text-nebula-500">{partner?.name ?? "They"} feel{partner ? "s" : ""}</span>
        <span className="az-emoji text-4xl">{partner?.mood ?? "💭"}</span>
        <span className="line-clamp-2 text-body-sm text-ink-secondary">
          {partner?.mood ? `${partner.note ? `"${partner.note}" · ` : ""}${ago(partner.at)}` : "Not shared yet"}
        </span>
      </div>
      {picking && (
        <div className="ll-rise col-span-2 flex flex-col gap-3 rounded-3xl bg-surface p-4 shadow-md">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={140}
            placeholder="Add a note (optional)"
            className="rounded-2xl bg-surface-low px-4 py-2.5 text-body-md focus:outline-none focus:ring-2 focus:ring-accent"
          />
          <div className="az-emoji grid grid-cols-5 gap-2 text-3xl">
            {MOODS.map((m) => (
              <button key={m} type="button" onClick={() => void pick(m)} className={"grid aspect-square place-items-center rounded-2xl transition-transform active:scale-90 " + (mine === m ? "bg-accent-tint" : "bg-surface-low")}>
                {m}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
