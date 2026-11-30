"use client";

import { useMemo, useRef, useState } from "react";
import { Heart, ImagePlus, Play, Trash2 } from "lucide-react";
import { PageTitle } from "@/components/shell/PageTitle";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Lightbox } from "@/components/ui/Lightbox";
import { api } from "@/lib/api";
import { uploadMedia } from "@/lib/upload";
import type { GalleryEntry } from "@/lib/types";
import { haptics } from "@/motion/haptics";

const ALL = "All";
const FAVS = "❤️ Favourites";
const VIDEOS = "Videos";

export function Gallery({ items: initial }: { items: GalleryEntry[] }) {
  const [items, setItems] = useState(initial);
  const [filter, setFilter] = useState<string>(ALL);
  const [open, setOpen] = useState<number | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const albums = useMemo(() => [...new Set(items.map((i) => i.album).filter(Boolean))] as string[], [items]);
  const shown = useMemo(
    () =>
      items.filter((i) =>
        filter === ALL ? true : filter === FAVS ? i.favorite : filter === VIDEOS ? i.media.mime.startsWith("video/") : i.album === filter,
      ),
    [items, filter],
  );

  // Grouped by month, the way a phone's photo app does it.
  const groups = useMemo(() => {
    const map = new Map<string, { entry: GalleryEntry; index: number }[]>();
    shown.forEach((entry, index) => {
      const label = new Date(entry.createdAt).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
      map.set(label, [...(map.get(label) ?? []), { entry, index }]);
    });
    return [...map.entries()];
  }, [shown]);

  async function upload(files: File[]) {
    const album = filter !== ALL && filter !== FAVS && filter !== VIDEOS ? filter : undefined;
    const added: GalleryEntry[] = [];
    const ids: string[] = [];
    for (const [i, f] of files.entries()) {
      try {
        const ref = await uploadMedia(f, (p) => setProgress(`Uploading ${i + 1} of ${files.length} · ${Math.round(p * 100)}%`));
        ids.push(ref.id);
        added.push({ id: `new-${ref.id}`, media: ref, favorite: false, album: album ?? null, caption: null, addedById: "", createdAt: new Date().toISOString() });
      } catch (e) {
        setProgress(e instanceof Error ? e.message : "Upload failed");
      }
    }
    if (ids.length) {
      await api("/gallery", { method: "POST", json: { mediaIds: ids, album } }).catch(() => {});
      setItems((list) => [...added.reverse(), ...list]);
      // Real ids for the new rows (favourite, remove) come from a fresh load.
      window.location.reload();
    }
    setProgress(null);
  }

  async function toggleFav(item: GalleryEntry) {
    haptics.tap();
    setItems((list) => list.map((i) => (i.id === item.id ? { ...i, favorite: !i.favorite } : i)));
    await api(`/gallery/${item.id}`, { method: "PATCH", json: { favorite: !item.favorite } }).catch(() => {});
  }

  async function remove(item: GalleryEntry) {
    setItems((list) => list.filter((i) => i.id !== item.id));
    await api(`/gallery/${item.id}`, { method: "DELETE" }).catch(() => {});
  }

  const tabs = [ALL, FAVS, VIDEOS, ...albums];

  return (
    <>
      <PageTitle
        title="Gallery"
        subtitle={`${items.length} photo${items.length === 1 ? "" : "s"} and videos of us`}
        action={
          <div className="flex gap-2">
            {items.length > 0 && (
              <Button variant="quiet" size="sm" onClick={() => setEditing(!editing)}>{editing ? "Done" : "Edit"}</Button>
            )}
            <Button size="sm" onClick={() => input.current?.click()}><ImagePlus size={18} /> Add</Button>
          </div>
        }
      />
      <input
        ref={input}
        type="file"
        accept="image/*,video/*"
        multiple
        hidden
        onChange={(e) => {
          const f = [...(e.target.files ?? [])];
          e.target.value = "";
          if (f.length) void upload(f);
        }}
      />

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilter(t)}
            className={"az-tab shrink-0 rounded-full px-4 py-2 text-label-lg transition-colors " + (filter === t ? "bg-accent text-on-accent" : "bg-surface text-ink-secondary shadow-sm")}
          >
            {t}
          </button>
        ))}
      </div>

      {progress && <p className="rounded-2xl bg-surface px-4 py-3 text-body-sm text-ink-secondary shadow-sm">{progress}</p>}

      {shown.length === 0 ? (
        <EmptyState
          icon={<ImagePlus size={22} />}
          title={filter === ALL ? "Your gallery is waiting" : "Nothing here yet"}
          body="Add photos and videos of the two of you. Photos from chat can be saved here too."
          action={<Button onClick={() => input.current?.click()}>Add photos</Button>}
        />
      ) : (
        groups.map(([label, entries]) => (
          <section key={label} className="flex flex-col gap-2">
            <h2 className="text-label-md uppercase text-ink-muted">{label}</h2>
            <div className="grid grid-cols-3 gap-1 sm:grid-cols-4">
              {entries.map(({ entry, index }) => (
                <div data-photo key={entry.id} className="group relative aspect-square overflow-hidden rounded-xl bg-surface-elevated">
                  <button type="button" onClick={() => setOpen(index)} className="size-full">
                    {entry.media.mime.startsWith("video/") ? (
                      <>
                        <video src={`${entry.media.url}#t=0.1`} muted playsInline preload="metadata" className="size-full object-cover" />
                        <Play size={18} className="absolute left-2 top-2 text-white drop-shadow" />
                      </>
                    ) : (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={entry.media.url} alt={entry.caption ?? ""} loading="lazy" className="size-full object-cover transition-transform group-hover:scale-105" />
                    )}
                  </button>
                  {editing ? (
                    <button type="button" aria-label="Remove from gallery" onClick={() => void remove(entry)} className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-full bg-error text-white shadow">
                      <Trash2 size={15} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label={entry.favorite ? "Unfavourite" : "Favourite"}
                      onClick={() => void toggleFav(entry)}
                      className="absolute bottom-1.5 right-1.5 grid size-8 place-items-center rounded-full bg-black/25 text-white backdrop-blur"
                    >
                      <Heart size={16} className={entry.favorite ? "fill-flame-400 text-flame-400" : ""} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        ))
      )}

      {open !== null && (
        <Lightbox items={shown.map((i) => ({ url: i.media.url, mime: i.media.mime, caption: i.caption }))} index={open} onClose={() => setOpen(null)} />
      )}
    </>
  );
}
