"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";

/** Their answer stays hidden until you've answered too: no copying. */
export function DailyQuestion({ question, mine, theirs, theyAnswered, partnerName }: {
  question: string;
  mine: string | null;
  theirs: string | null;
  theyAnswered: boolean;
  partnerName: string;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    await api("/question", { method: "POST", json: { answer: text } }).catch(() => {});
    setBusy(false);
    router.refresh();
  }

  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-surface p-5 shadow-sm">
      <span className="text-label-md uppercase text-accent">Today&apos;s question</span>
      <h2 className="font-display text-headline-sm text-ink">{question}</h2>
      {mine ? (
        <div className="flex flex-col gap-3">
          <div className="rounded-2xl bg-flame-50 p-3">
            <p className="text-label-md uppercase text-accent">You</p>
            <p className="whitespace-pre-wrap text-body-md">{mine}</p>
          </div>
          <div className="rounded-2xl bg-nebula-50 p-3">
            <p className="text-label-md uppercase text-nebula-500">{partnerName}</p>
            <p className="whitespace-pre-wrap text-body-md text-ink">{theirs ?? `Waiting for ${partnerName} to answer...`}</p>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3">
          {theyAnswered && (
            <p className="flex items-center gap-2 text-body-sm text-nebula-500"><Lock size={14} /> {partnerName} answered. Answer to unlock theirs.</p>
          )}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            placeholder="Your answer..."
            className="resize-none rounded-2xl bg-surface-low px-4 py-3 text-body-md focus:outline-none focus:ring-2 focus:ring-accent"
          />
          <Button type="submit" loading={busy} disabled={!text.trim()}>Answer</Button>
        </form>
      )}
    </section>
  );
}
