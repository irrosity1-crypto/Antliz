"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Check, Plus, Trash2, X } from "lucide-react";
import { api } from "@/lib/api";
import { CATEGORIES, countdownParts, type Category } from "@/lib/plans";
import { haptics } from "@/motion/haptics";

export function Countdown({ to }: { to: string }) {
  const [parts, setParts] = useState(() => countdownParts(new Date(to)));
  useEffect(() => {
    const t = window.setInterval(() => setParts(countdownParts(new Date(to))), 1000);
    return () => window.clearInterval(t);
  }, [to]);
  if (parts.done) return <p className="text-center font-display text-headline-md">It&apos;s happening! 🎉</p>;
  const cells = [["days", parts.days], ["hrs", parts.hours], ["min", parts.minutes], ["sec", parts.seconds]] as const;
  return (
    <div className="grid grid-cols-4 gap-2">
      {cells.map(([label, n]) => (
        <div key={label} className="flex flex-col items-center rounded-2xl bg-white/15 py-3">
          <span className="font-display text-headline-lg tabular-nums leading-none">{n}</span>
          <span className="text-label-sm uppercase opacity-80">{label}</span>
        </div>
      ))}
    </div>
  );
}

type Item = { id: string; text: string; done: boolean };

export function Checklist({ planId, items: initial }: { planId: string; items: Item[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [draft, setDraft] = useState("");

  useEffect(() => setItems(initial), [initial]);

  async function patch(json: object) {
    await api(`/plans/${planId}`, { method: "PATCH", json }).catch(() => {});
    router.refresh();
  }

  return (
    <section className="flex flex-col gap-2 rounded-3xl bg-surface p-5 shadow-sm">
      <h2 className="text-title-md text-ink">
        To-do {items.length > 0 && <span className="text-ink-muted">· {items.filter((i) => i.done).length}/{items.length}</span>}
      </h2>
      {items.map((i) => (
        <div key={i.id} className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setItems(items.map((x) => (x.id === i.id ? { ...x, done: !x.done } : x)));
              void patch({ toggleItemId: i.id });
            }}
            className={"grid size-7 shrink-0 place-items-center rounded-full border-2 transition-colors " + (i.done ? "border-success bg-success text-white" : "border-line")}
            aria-label={i.done ? "Mark not done" : "Mark done"}
          >
            {i.done && <Check size={15} strokeWidth={3} />}
          </button>
          <span className={"flex-1 text-body-lg " + (i.done ? "text-ink-muted line-through" : "text-ink")}>{i.text}</span>
          <button
            type="button"
            aria-label="Remove"
            onClick={() => {
              setItems(items.filter((x) => x.id !== i.id));
              void patch({ removeItemId: i.id });
            }}
            className="text-ink-muted"
          >
            <X size={16} />
          </button>
        </div>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          void patch({ addItem: draft.trim() });
          setDraft("");
        }}
        className="mt-1 flex gap-2"
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a to-do"
          className="flex-1 rounded-2xl bg-surface-low px-4 py-2.5 text-body-md focus:outline-none focus:ring-2 focus:ring-accent"
        />
        <button type="submit" aria-label="Add" className="grid size-11 place-items-center rounded-full bg-accent-tint text-accent"><Plus size={18} /></button>
      </form>
    </section>
  );
}

function icsStamp(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function icsEscape(s: string) {
  return s.replace(/[\\,;]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
}

/** A real calendar entry, so the phone's own calendar reminds you too. */
export function PlanActions({ plan }: {
  plan: { id: string; title: string; startsAt: string; allDay: boolean; location: string | null; notes: string | null };
}) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);

  function addToCalendar() {
    const start = new Date(plan.startsAt);
    const end = new Date(start.getTime() + (plan.allDay ? 86_400_000 : 2 * 3_600_000));
    const day = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");
    const body = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Antliz//EN",
      "BEGIN:VEVENT",
      `UID:${plan.id}@antliz`,
      `DTSTAMP:${icsStamp(new Date())}`,
      plan.allDay ? `DTSTART;VALUE=DATE:${day(start)}` : `DTSTART:${icsStamp(start)}`,
      plan.allDay ? `DTEND;VALUE=DATE:${day(end)}` : `DTEND:${icsStamp(end)}`,
      `SUMMARY:${icsEscape(plan.title)}`,
      ...(plan.location ? [`LOCATION:${icsEscape(plan.location)}`] : []),
      ...(plan.notes ? [`DESCRIPTION:${icsEscape(plan.notes)}`] : []),
      "BEGIN:VALARM",
      "TRIGGER:-PT2H",
      "ACTION:DISPLAY",
      "DESCRIPTION:Reminder",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([body], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${plan.title.replace(/[^\w ]+/g, "").trim() || "plan"}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex gap-2">
      <button type="button" onClick={addToCalendar} className="flex flex-1 items-center justify-center gap-2 rounded-full bg-surface px-4 py-3 text-label-lg text-ink shadow-sm">
        <CalendarPlus size={18} /> Add to calendar
      </button>
      <button
        type="button"
        onClick={async () => {
          if (!armed) {
            setArmed(true);
            window.setTimeout(() => setArmed(false), 3000);
            return;
          }
          await api(`/plans/${plan.id}`, { method: "DELETE" }).catch(() => {});
          router.push("/plans");
          router.refresh();
        }}
        className={"flex items-center justify-center gap-2 rounded-full px-4 py-3 text-label-lg shadow-sm " + (armed ? "bg-error text-white" : "bg-surface text-error")}
      >
        <Trash2 size={18} /> {armed ? "Sure?" : "Remove"}
      </button>
    </div>
  );
}

/** Change what kind of plan this is, if it was filed under the wrong one. */
export function CategoryPicker({ planId, current }: { planId: string; current: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(current);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="w-fit text-label-lg text-ink-muted underline">
        Change category
      </button>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      {(Object.keys(CATEGORIES) as Category[]).map((k) => (
        <button
          key={k}
          type="button"
          onClick={async () => {
            setValue(k);
            setOpen(false);
            await api(`/plans/${planId}`, { method: "PATCH", json: { category: k } }).catch(() => {});
            router.refresh();
          }}
          className={"az-emoji flex items-center gap-1.5 rounded-full px-3 py-1.5 text-label-lg " + (value === k ? "bg-accent text-on-accent" : "bg-surface text-ink-secondary shadow-sm")}
        >
          {CATEGORIES[k].emoji} {CATEGORIES[k].label}
        </button>
      ))}
    </div>
  );
}
