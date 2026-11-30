"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Textarea } from "@/components/ui/Field";
import { ApiError, api } from "@/lib/api";
import { CATEGORIES, guessCategory, type Category } from "@/lib/plans";

const IDEAS: Record<Category, string[]> = {
  shopping: ["Make a list", "Set a budget", "Check the sales"],
  food: ["Book a table", "Check the menu"],
  movie: ["Buy tickets", "Pick seats", "Snacks"],
  church: ["Pick outfits", "Leave by"],
  sport: ["Pack water", "Bring towels"],
  study: ["Gather notes", "Snacks for focus"],
  chill: ["Snacks", "Pick a movie", "Comfy clothes"],
  date: ["Book the table", "Pick an outfit", "Buy flowers"],
  trip: ["Book transport", "Book the stay", "Pack", "Charge the camera"],
  anniversary: ["Get a gift", "Write a card", "Plan the surprise"],
  birthday: ["Order the cake", "Get a gift", "Invite friends"],
  event: ["Get tickets", "Sort transport"],
  other: [],
};

export function PlanForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  // Follows the title ("buy clothes" → Shopping) until you tap a category yourself.
  const [picked, setPicked] = useState<Category | null>(null);
  const category: Category = picked ?? guessCategory(title) ?? "other";
  const [allDay, setAllDay] = useState(false);
  const [items, setItems] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const date = String(f.get("date"));
    const time = allDay ? "12:00" : String(f.get("time") || "19:00");
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ id: string }>("/plans", {
        method: "POST",
        json: {
          title,
          category,
          startsAt: new Date(`${date}T${time}`).toISOString(),
          allDay,
          location: f.get("location") || undefined,
          notes: f.get("notes") || undefined,
          items: draft.trim() ? [...items, draft.trim()] : items,
        },
      });
      router.push(`/plans/${res.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't save the plan.");
      setBusy(false);
    }
  }

  function add() {
    if (!draft.trim()) return;
    setItems([...items, draft.trim()]);
    setDraft("");
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 rounded-3xl bg-surface p-5 shadow-sm">
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
        {(Object.keys(CATEGORIES) as Category[]).map((k) => (
          <button key={k} type="button" onClick={() => setPicked(k)} className={"flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-label-lg " + (category === k ? "bg-accent text-on-accent" : "bg-surface-low text-ink-secondary")}>
            <span className="az-emoji text-base">{CATEGORIES[k].emoji}</span> {CATEGORIES[k].label}
          </button>
        ))}
      </div>
      <Field label="What's the plan?" name="title" placeholder="Sunset dinner at the beach" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date" name="date" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
        {!allDay && <Field label="Time" name="time" type="time" defaultValue="19:00" />}
      </div>
      <label className="flex items-center gap-3 px-1 text-body-md text-ink-secondary">
        <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} className="size-4 accent-[var(--ll-accent)]" /> All day
      </label>
      <Field label="Where" name="location" placeholder="Optional" maxLength={160} />
      <Textarea label="Notes" name="notes" rows={3} placeholder="Dress code, ideas, surprises..." maxLength={3000} />
      <div className="flex flex-col gap-2">
        <span className="px-1 text-label-lg text-ink-secondary">To-do list</span>
        {items.map((t, i) => (
          <div key={i} className="flex items-center gap-2 rounded-2xl bg-surface-low px-4 py-2.5 text-body-md">
            <span className="flex-1">{t}</span>
            <button type="button" aria-label="Remove" onClick={() => setItems(items.filter((_, j) => j !== i))} className="text-ink-muted"><X size={16} /></button>
          </div>
        ))}
        <div className="flex gap-2">
          <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} placeholder="Add something to do" className="flex-1 rounded-2xl bg-surface-low px-4 py-2.5 text-body-md focus:outline-none focus:ring-2 focus:ring-accent" />
          <button type="button" onClick={add} aria-label="Add" className="grid size-11 place-items-center rounded-full bg-accent-tint text-accent"><Plus size={18} /></button>
        </div>
        {IDEAS[category].filter((x) => !items.includes(x)).length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {IDEAS[category].filter((x) => !items.includes(x)).map((idea) => (
              <button key={idea} type="button" onClick={() => setItems([...items, idea])} className="rounded-full border border-line px-3 py-1 text-label-lg text-ink-secondary">+ {idea}</button>
            ))}
          </div>
        )}
      </div>
      {error && <p role="alert" className="text-body-sm text-error">{error}</p>}
      <Button type="submit" size="lg" loading={busy}>Save plan</Button>
    </form>
  );
}
