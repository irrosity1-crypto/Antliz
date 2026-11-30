"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Field, Textarea } from "@/components/ui/Field";
import { ApiError, api } from "@/lib/api";

const PROMPTS = ["Open when you miss me", "Open on our anniversary", "Open when you can't sleep", "Open on your birthday", "Open when you need a smile", "Open when we've had a fight"];

export function LetterForm({ partnerName }: { partnerName: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await api("/letters", { method: "POST", json: { title, body: f.get("body"), openOn: f.get("openOn") } });
      router.push("/letters");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't seal it.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 rounded-3xl bg-surface p-5 shadow-sm">
      <div className="flex flex-wrap gap-1.5">
        {PROMPTS.map((p) => (
          <button key={p} type="button" onClick={() => setTitle(p)} className={"rounded-full px-3 py-1.5 text-label-lg " + (title === p ? "bg-nebula-500 text-white" : "bg-nebula-50 text-nebula-600")}>{p}</button>
        ))}
      </div>
      <Field label="On the envelope" name="title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} />
      <Textarea label={`Dear ${partnerName},`} name="body" rows={12} required maxLength={20000} placeholder="Write from the heart..." className="font-display text-body-lg" />
      <Field label="Can be opened on" name="openOn" type="date" min={tomorrow} defaultValue={tomorrow} required hint="Until then it stays sealed. Even you can't read it back." />
      {error && <p role="alert" className="text-body-sm text-error">{error}</p>}
      <Button type="submit" size="lg" loading={busy}>Seal the letter</Button>
    </form>
  );
}
