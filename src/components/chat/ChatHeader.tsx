"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";

export function ChatHeader({ name, status, back = "/home", dark = false, right }: { name: string; status: string; back?: string; dark?: boolean; right?: ReactNode }) {
  return (
    <header className={"flex shrink-0 items-center gap-2 px-2 pb-2 pt-safe shadow-sm backdrop-blur-xl " + (dark ? "bg-nebula-900/90 text-white" : "bg-surface/90 text-ink")}>
      <Link href={back} aria-label="Back" className="mt-2 grid size-10 place-items-center rounded-full"><ChevronLeft size={24} /></Link>
      <span className="mt-2 grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-tr from-nebula-400 to-flame-300 font-display text-title-md text-white">
        {name.slice(0, 1).toUpperCase()}
      </span>
      <div className="mt-2 flex min-w-0 flex-1 flex-col">
        <span className="truncate text-title-md">{name}</span>
        <span className={"truncate text-body-sm " + (status === "typing..." ? "text-accent" : dark ? "text-white/60" : "text-ink-muted")}>{status || " "}</span>
      </div>
      <div className="mt-2 flex items-center gap-1">{right}</div>
    </header>
  );
}

export function TypingBubble({ dark = false }: { dark?: boolean }) {
  return (
    <div className="mt-2.5 flex">
      <span className={"flex items-center gap-1 rounded-[1.15rem] rounded-tl-md px-4 py-3 shadow-sm " + (dark ? "bg-nebula-700" : "bg-surface")}>
        {[0, 1, 2].map((i) => <span key={i} className="az-dot size-1.5 rounded-full bg-ink-muted" style={{ animationDelay: `${i * 160}ms` }} />)}
      </span>
    </div>
  );
}

export function DayChip({ label, dark = false }: { label: string; dark?: boolean }) {
  return (
    <div className="sticky top-1 z-10 my-3 flex justify-center">
      <span className={"rounded-full px-3 py-1 text-label-md shadow-sm " + (dark ? "bg-nebula-800 text-white/70" : "bg-surface text-ink-secondary")}>{label}</span>
    </div>
  );
}
