"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus, X } from "lucide-react";
import { api } from "@/lib/api";
import { confetti } from "@/lib/confetti";
import { haptics } from "@/motion/haptics";

type Item = { id: string; text: string; emoji: string; doneAt: string | null; doneBy: string | null };

const EMOJI = ["\u{1F30D}", "\u{1F3D6}️", "\u{1F3A2}", "\u{1F377}", "\u{1F3D4}️", "\u{1F3B6}", "\u{1F373}", "\u{1F4F8}", "\u{1F3E0}", "\u{1F48D}", "\u{1F6F6}", "\u{1F386}"];

export function BucketList({ items: initial }: { items: Item[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [text, setText] = useState("");
  const [emoji, setEmoji] = useState(EMOJI[0]!);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    await api("/bucket", { method: "POST", json: { text: text.trim(), emoji } }).catch(() => {});
    setText("");
    router.refresh();
    window.location.reload();
  }

  async function toggle(item: Item) {
    const done = !item.doneAt;
    if (done) {
      haptics.ceremonyRipple();
      confetti();
    }
    setItems((list) => list.map((i) => (i.id === item.id ? { ...i, doneAt: done ? new Date().toISOString() : null, doneBy: done ? "You" : null } : i)));
    await api(`/bucket/${item.id}`, { method: "PATCH", json: { done } }).catch(() => {});
  }

  async function remove(item: Item) {
    setItems((list) => list.filter((i) => i.id !== item.id));
    await api(`/bucket/${item.id}`, { method: "DELETE" }).catch(() => {});
  }

  const todo = items.filter((i) => !i.doneAt);
  const done = items.filter((i) => i.doneAt);

  return (
    <>
      <form onSubmit={add} className="flex flex-col gap-3 rounded-3xl bg-surface p-4 shadow-sm">
        <div className="az-emoji no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1 text-2xl">
          {EMOJI.map((e) => (
            <button key={e} type="button" onClick={() => setEmoji(e)} className={"grid size-11 shrink-0 place-items-center rounded-xl " + (emoji === e ? "bg-accent-tint ring-2 ring-accent" : "bg-surface-low")}>{e}</button>
          ))}
        </div>
        <div className="flex gap-2">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder="See the northern lights together..." className="flex-1 rounded-2xl bg-surface-low px-4 py-3 text-body-md focus:outline-none focus:ring-2 focus:ring-accent" />
          <button type="submit" aria-label="Add" className="grid size-12 place-items-center rounded-full bg-gradient-to-tr from-accent to-accent-bright text-on-accent shadow-md"><Plus /></button>
        </div>
      </form>

      <ul data-reveal-stagger className="flex flex-col gap-2">
        {todo.map((i) => (
          <li key={i.id} className="flex items-center gap-3 rounded-3xl bg-surface p-3 pr-4 shadow-sm">
            <span className="az-emoji grid size-12 shrink-0 place-items-center rounded-2xl bg-amber-50 text-2xl">{i.emoji}</span>
            <span className="flex-1 text-body-lg text-ink">{i.text}</span>
            <button type="button" aria-label="Done!" onClick={() => void toggle(i)} className="grid size-9 place-items-center rounded-full border-2 border-line text-transparent hover:text-success"><Check size={18} /></button>
          </li>
        ))}
      </ul>

      {done.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-label-md uppercase text-ink-muted">Done together</h2>
          {done.map((i) => (
            <div key={i.id} className="flex items-center gap-3 rounded-3xl bg-success/10 p-3 pr-4">
              <span className="az-emoji grid size-12 shrink-0 place-items-center rounded-2xl bg-surface text-2xl">{i.emoji}</span>
              <span className="flex flex-1 flex-col">
                <span className="text-body-lg text-ink">{i.text}</span>
                <span className="text-body-sm text-ink-muted">
                  {new Date(i.doneAt!).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                  {i.doneBy ? ` · ticked by ${i.doneBy}` : ""}
                </span>
              </span>
              <button type="button" aria-label="Not done yet" onClick={() => void toggle(i)} className="grid size-9 place-items-center rounded-full bg-success text-white"><Check size={18} /></button>
              <button type="button" aria-label="Remove" onClick={() => void remove(i)} className="text-ink-muted"><X size={16} /></button>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
