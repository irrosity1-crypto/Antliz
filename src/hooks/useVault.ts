"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { put } from "@/lib/upload";
import { decryptText, encryptFile, encryptText } from "@/lib/vault-crypto";
import type { PartnerState, VaultMessage, VaultPage } from "@/lib/types";

export type Plain = VaultMessage & { text: string | null };

/** The vault's conversation. Everything decrypts here, in memory, and nowhere else. */
export function useVault(key: CryptoKey, myId: string, onLocked: () => void) {
  const [messages, setMessages] = useState<Plain[]>([]);
  const [partner, setPartner] = useState<PartnerState>({ typing: false, deliveredSeq: 0, readSeq: 0, lastActiveAt: null });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const cursor = useRef<string | null>(null);
  const lockedRef = useRef(onLocked);
  lockedRef.current = onLocked;

  const ingest = useCallback(async (list: VaultMessage[]) => {
    if (!list.length) return;
    const plain = await Promise.all(
      list.map(async (m) => ({
        ...m,
        text: m.cipher && m.iv ? await decryptText(key, m.cipher, m.iv).catch(() => "🔐 (couldn't decrypt)") : null,
      })),
    );
    setMessages((prev) => {
      const byId = new Map(prev.map((m) => [m.id, m]));
      for (const m of plain) byId.set(m.id, m);
      return [...byId.values()].sort((a, b) => a.seq - b.seq);
    });
    const top = plain.at(-1)?.seq ?? 0;
    if (top && document.visibilityState === "visible") void api("/chat/read", { method: "POST", json: { seq: top, vault: true } }).catch(() => {});
  }, [key]);

  useEffect(() => {
    let stop = false;
    let timer: number | undefined;
    async function poll() {
      try {
        const q = cursor.current ? `?since=${encodeURIComponent(cursor.current)}` : "";
        const page = await api<VaultPage>(`/vault/messages${q}`);
        if (stop) return;
        cursor.current = page.cursor;
        setPartner(page.partner);
        await ingest(page.messages);
      } catch (e) {
        if (e instanceof ApiError && (e.status === 403 || e.status === 401)) return lockedRef.current();
      } finally {
        if (!stop) setLoading(false);
      }
      if (!stop) timer = window.setTimeout(poll, 2500);
    }
    void poll();
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [ingest]);

  const sendText = useCallback(async (text: string, replyToId?: string) => {
    const sealed = await encryptText(key, text);
    const res = await api<{ message: VaultMessage }>("/vault/messages", {
      method: "POST",
      json: { ...sealed, replyToId, clientKey: `${myId}-${Date.now()}-${Math.random().toString(36).slice(2)}` },
    });
    await ingest([res.message]);
  }, [key, myId, ingest]);

  const sendFiles = useCallback(async (files: File[], viewOnce: boolean, replyToId?: string) => {
    const ids: string[] = [];
    try {
      for (const [i, file] of files.entries()) {
        setBusy(`Encrypting ${i + 1} of ${files.length}...`);
        const sealed = await encryptFile(key, file);
        const ticket = await api<{ mediaId: string; upload: { url: string; headers: Record<string, string> } }>("/vault/media/tickets", {
          method: "POST",
          json: { sizeBytes: sealed.blob.size, iv: sealed.iv, metaCipher: sealed.metaCipher, metaIv: sealed.metaIv },
        });
        await put(ticket.upload.url, sealed.blob, ticket.upload.headers, (p) => setBusy(`Uploading ${i + 1} of ${files.length}: ${Math.round(p * 100)}%`));
        await api(`/vault/media/${ticket.mediaId}/complete`, { method: "POST" });
        ids.push(ticket.mediaId);
      }
      const res = await api<{ message: VaultMessage }>("/vault/messages", {
        method: "POST",
        json: { mediaIds: ids, viewOnce, replyToId, clientKey: `${myId}-${Date.now()}-${Math.random().toString(36).slice(2)}` },
      });
      await ingest([res.message]);
    } finally {
      setBusy(null);
    }
  }, [key, myId, ingest]);

  const unsend = useCallback(async (id: string) => {
    await api(`/vault/messages/${id}`, { method: "DELETE" });
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, deleted: true, text: null, media: [] } : m)));
  }, []);

  const hide = useCallback(async (id: string) => {
    await api(`/vault/messages/${id}/hide`, { method: "POST" });
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, hidden: true, text: null, media: [] } : m)));
  }, []);

  const consume = useCallback(async (id: string) => {
    await api(`/vault/messages/${id}/consume`, { method: "POST" }).catch(() => {});
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, consumed: true, media: [], text: null } : m)));
  }, []);

  const lastTyping = useRef(0);
  const typing = useCallback(() => {
    if (Date.now() - lastTyping.current < 3500) return;
    lastTyping.current = Date.now();
    void api("/chat/typing?vault=1", { method: "POST" }).catch(() => {});
  }, []);

  return { messages, partner, loading, busy, sendText, sendFiles, unsend, hide, consume, typing };
}
