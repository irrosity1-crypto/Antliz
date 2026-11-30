"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Textarea } from "@/components/ui/Field";
import { ApiError, api } from "@/lib/api";
import { uploadMedia } from "@/lib/upload";

const MOODS = ["🥰", "😂", "🥹", "😍", "🎉", "🌅", "🍽️", "🏖️", "🎬", "💃", "🌧️", "😴"];

export function MemoryComposer() {
  const router = useRouter();
  const [files, setFiles] = useState<{ file: File; url: string }[]>([]);
  const [mood, setMood] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const today = new Date().toISOString().slice(0, 10);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError(null);
    try {
      const mediaIds: string[] = [];
      for (const [i, item] of files.entries()) {
        const ref = await uploadMedia(item.file, (p) => setStatus(`Uploading ${i + 1} of ${files.length} · ${Math.round(p * 100)}%`));
        mediaIds.push(ref.id);
      }
      setStatus("Saving...");
      await api("/memories", {
        method: "POST",
        json: {
          title: f.get("title"),
          body: f.get("body") || undefined,
          happenedOn: f.get("happenedOn"),
          place: f.get("place") || undefined,
          mood: mood ?? undefined,
          mediaIds,
        },
      });
      router.push("/memories");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : "Couldn't save it.");
      setStatus(null);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 rounded-3xl bg-surface p-5 shadow-sm">
      <Field label="What happened?" name="title" placeholder="Our first picnic" required maxLength={120} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="When" name="happenedOn" type="date" defaultValue={today} max={today} required />
        <Field label="Where" name="place" placeholder="Labadi Beach" maxLength={120} />
      </div>
      <div className="flex flex-col gap-2">
        <span className="px-1 text-label-lg text-ink-secondary">Feeling</span>
        <div className="az-emoji grid grid-cols-6 gap-2 text-2xl">
          {MOODS.map((m) => (
            <button key={m} type="button" onClick={() => setMood(mood === m ? null : m)} className={"grid aspect-square place-items-center rounded-2xl transition-transform active:scale-90 " + (mood === m ? "bg-accent-tint ring-2 ring-accent" : "bg-surface-low")}>
              {m}
            </button>
          ))}
        </div>
      </div>
      <Textarea label="The story" name="body" placeholder="Write what you want to remember..." rows={5} maxLength={5000} />
      <div className="flex flex-col gap-2">
        <span className="px-1 text-label-lg text-ink-secondary">Photos and videos</span>
        <div className="grid grid-cols-4 gap-2">
          {files.map((f, i) => (
            <div key={f.url} className="relative aspect-square overflow-hidden rounded-xl bg-surface-elevated">
              {f.file.type.startsWith("video/") ? <video src={f.url} muted className="size-full object-cover" /> : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={f.url} alt="" className="size-full object-cover" />
              )}
              <button type="button" aria-label="Remove" onClick={() => { URL.revokeObjectURL(f.url); setFiles(files.filter((_, j) => j !== i)); }} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/50 text-white"><X size={14} /></button>
            </div>
          ))}
          <button type="button" onClick={() => input.current?.click()} className="grid aspect-square place-items-center rounded-xl border-2 border-dashed border-line text-ink-muted"><ImagePlus /></button>
        </div>
        <input ref={input} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => {
          const list = [...(e.target.files ?? [])].map((file) => ({ file, url: URL.createObjectURL(file) }));
          e.target.value = "";
          setFiles((cur) => [...cur, ...list].slice(0, 30));
        }} />
        <p className="px-1 text-body-sm text-ink-muted">They&apos;ll also appear in the gallery.</p>
      </div>
      {error && <p role="alert" className="text-body-sm text-error">{error}</p>}
      <Button type="submit" size="lg" loading={status !== null}>{status ?? "Keep this memory"}</Button>
    </form>
  );
}
