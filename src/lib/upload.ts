"use client";

import { api } from "@/lib/api";
import type { MediaRef } from "@/lib/types";

/** PUT straight to storage. XHR, because fetch still can't report upload progress. */
export function put(url: string, body: Blob, headers: Record<string, string>, onProgress?: (f: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection."));
    xhr.send(body);
  });
}

const MAX_EDGE = 2560;

/**
 * Phone photos are 4–12 MB; shrinking to 2560px makes them upload in seconds
 * and still look perfect on any screen. GIFs keep their animation and HEIC
 * goes through untouched (canvas can't always decode it).
 */
export async function prepareImage(file: File): Promise<{ blob: Blob; type: string; width?: number; height?: number }> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || /hei[cf]/.test(file.type)) {
    return { blob: file, type: file.type };
  }
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
    if (scale === 1 && file.size < 2.5 * 1024 * 1024) {
      bitmap.close();
      return { blob: file, type: file.type, width, height };
    }
    const w = Math.round(width * scale);
    const h = Math.round(height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.86));
    return blob ? { blob, type: "image/jpeg", width: w, height: h } : { blob: file, type: file.type, width, height };
  } catch {
    return { blob: file, type: file.type };
  }
}

/** Upload one file and return its permanent reference. */
export async function uploadMedia(file: File | Blob, onProgress?: (f: number) => void): Promise<MediaRef> {
  const source = file instanceof File ? await prepareImage(file) : { blob: file, type: file.type };
  const ticket = await api<{ mediaId: string; upload: { url: string; headers: Record<string, string> } }>("/media/tickets", {
    method: "POST",
    json: { mime: source.type || "application/octet-stream", sizeBytes: source.blob.size },
  });
  await put(ticket.upload.url, source.blob, ticket.upload.headers, onProgress);
  const done = await api<{ media: MediaRef }>(`/media/${ticket.mediaId}/complete`, {
    method: "POST",
    json: "width" in source ? { width: source.width, height: source.height } : {},
  });
  return done.media;
}
