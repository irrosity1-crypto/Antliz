"use client";

import { useEffect, useState } from "react";
import { Eye, Film, ImageIcon, Loader2, Lock, Mic } from "lucide-react";
import { AudioNote } from "@/components/chat/AudioNote";
import { api } from "@/lib/api";
import { decryptFile, decryptMeta, type FileMeta } from "@/lib/vault-crypto";
import type { VaultMediaRef } from "@/lib/types";

/** Fetch the encrypted bytes and decrypt them into an in-memory blob URL. */
export async function openSealed(key: CryptoKey, ref: VaultMediaRef, meta: FileMeta): Promise<string> {
  const { url } = await api<{ url: string }>(`/vault/media/${ref.id}`);
  const res = await fetch(url, { cache: "no-store", referrerPolicy: "no-referrer" });
  if (!res.ok) throw new Error("Couldn't download it.");
  const blob = await decryptFile(key, await res.arrayBuffer(), ref.iv, meta.mime);
  return URL.createObjectURL(blob);
}

/**
 * One sealed photo, video or voice note. Nothing is fetched or decrypted until
 * you tap it, and until then it's a blurred placeholder, so a glance over your
 * shoulder never shows anything.
 */
export function VaultMediaTile({ cryptoKey, media, onOpen }: {
  cryptoKey: CryptoKey;
  media: VaultMediaRef;
  onOpen: (src: string, meta: FileMeta) => void;
}) {
  const [meta, setMeta] = useState<FileMeta | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");

  useEffect(() => {
    void decryptMeta(cryptoKey, media.metaCipher, media.metaIv).then(setMeta).catch(() => setState("error"));
  }, [cryptoKey, media]);

  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);

  async function reveal() {
    if (!meta) return;
    if (src) return onOpen(src, meta);
    setState("loading");
    try {
      const url = await openSealed(cryptoKey, media, meta);
      setSrc(url);
      setState("idle");
      if (!meta.mime.startsWith("audio/")) onOpen(url, meta);
    } catch {
      setState("error");
    }
  }

  const kind = meta?.mime.startsWith("video/") ? "video" : meta?.mime.startsWith("audio/") ? "audio" : "image";
  if (kind === "audio" && src) return <AudioNote src={src} />;

  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); void reveal(); }}
      className="relative grid h-44 w-52 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-nebula-700 via-flame-800 to-nebula-900 text-white"
    >
      {src && kind === "image" && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={src} alt="" className="az-veil absolute inset-0 size-full object-cover" />
      )}
      <span className="relative flex flex-col items-center gap-1.5 text-body-sm">
        {state === "loading" ? <Loader2 className="animate-spin" /> : state === "error" ? <Lock /> : kind === "video" ? <Film /> : kind === "audio" ? <Mic /> : <ImageIcon />}
        <span className="flex items-center gap-1 opacity-90">
          {state === "error" ? "Unavailable" : state === "loading" ? "Decrypting..." : <><Eye size={14} /> Tap to view</>}
        </span>
        {meta && <span className="text-[11px] opacity-60">{(meta.size / 1024 / 1024).toFixed(1)} MB</span>}
      </span>
    </button>
  );
}
