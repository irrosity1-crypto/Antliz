"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { mediaLabel } from "@/lib/chat-source";
import { loadChatCopy, saveChatCopy } from "@/lib/offline";
import type { ChatMessage, ChatPage, MediaRef, PartnerState } from "@/lib/types";

export type Pending = {
  clientKey: string;
  body: string | null;
  media: MediaRef[];
  replyTo: ChatMessage["replyTo"];
  createdAt: string;
  state: "sending" | "failed";
};

const ACTIVE_MS = 2000;
const HIDDEN_MS = 8000;

/**
 * Nova's sync model: the server's seq orders everything, a poll asks for what
 * changed since a cursor, and every merge is by id so duplicates are harmless.
 */
export function useChat(myId: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [partner, setPartner] = useState<PartnerState>({ typing: false, deliveredSeq: 0, readSeq: 0, lastActiveAt: null });
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [offline, setOffline] = useState(false);
  const cursor = useRef<string | null>(null);
  const readSent = useRef(0);

  // Show the last messages straight away, even with no data, like WhatsApp.
  useEffect(() => {
    const copy = loadChatCopy<ChatMessage>();
    if (copy.length) {
      setMessages((prev) => (prev.length ? prev : copy));
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (!loading) saveChatCopy(messages);
  }, [messages, loading]);

  const merge = useCallback((incoming: ChatMessage[]) => {
    if (!incoming.length) return;
    setMessages((prev) => {
      const byId = new Map(prev.map((m) => [m.id, m]));
      for (const m of incoming) byId.set(m.id, m);
      return [...byId.values()].sort((a, b) => a.seq - b.seq);
    });
  }, []);

  const markRead = useCallback(async (list: ChatMessage[]) => {
    if (document.visibilityState !== "visible") return;
    const top = list.at(-1)?.seq ?? 0;
    if (top <= readSent.current) return;
    readSent.current = top;
    await api("/chat/read", { method: "POST", json: { seq: top } }).catch(() => (readSent.current = 0));
  }, []);

  useEffect(() => {
    let stop = false;
    let timer: number | undefined;
    let latestList: ChatMessage[] = [];

    async function poll(first: boolean) {
      try {
        const q = first || !cursor.current ? "" : `?since=${encodeURIComponent(cursor.current)}`;
        const page = await api<ChatPage>(`/chat/messages${q}`);
        if (stop) return;
        cursor.current = page.cursor;
        setPartner(page.partner);
        if (first) setHasMore(Boolean(page.hasMore));
        merge(page.messages);
        if (page.messages.length) {
          latestList = [...latestList, ...page.messages].sort((a, b) => a.seq - b.seq);
          void markRead(latestList);
        }
        setOffline(false);
      } catch {
        if (!stop) setOffline(true);
      } finally {
        if (first && !stop) setLoading(false);
      }
    }

    function schedule() {
      const visible = document.visibilityState === "visible";
      timer = window.setTimeout(async () => {
        await poll(false);
        if (!stop) schedule();
      }, visible ? ACTIVE_MS : HIDDEN_MS);
    }

    void poll(true).then(schedule);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void poll(false);
        void markRead(latestList);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stop = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [merge, markRead]);

  const loadOlder = useCallback(async () => {
    const first = messages[0];
    if (!first) return;
    const page = await api<ChatPage>(`/chat/messages?before=${first.seq}`);
    setHasMore(Boolean(page.hasMore));
    merge(page.messages);
  }, [messages, merge]);

  const post = useCallback(async (p: Pending, replyToId?: string) => {
    try {
      const res = await api<{ message: ChatMessage }>("/chat/messages", {
        method: "POST",
        json: { body: p.body ?? undefined, mediaIds: p.media.map((m) => m.id), clientKey: p.clientKey, replyToId },
      });
      merge([res.message]);
      setPending((list) => list.filter((x) => x.clientKey !== p.clientKey));
    } catch {
      setPending((list) => list.map((x) => (x.clientKey === p.clientKey ? { ...x, state: "failed" } : x)));
    }
  }, [merge]);

  const send = useCallback((body: string | null, media: MediaRef[] = [], replyTo: ChatMessage | null = null) => {
    const p: Pending = {
      clientKey: `${myId}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      body,
      media,
      replyTo: replyTo
        ? {
            id: replyTo.id,
            authorId: replyTo.authorId,
            excerpt: replyTo.body?.slice(0, 140) ?? mediaLabel(replyTo.media.map((m) => m.mime)),
            mediaId: replyTo.media.find((m) => m.mime.startsWith("image/"))?.id ?? null,
          }
        : null,
      createdAt: new Date().toISOString(),
      state: "sending",
    };
    setPending((list) => [...list, p]);
    void post(p, replyTo?.id);
  }, [myId, post]);

  const retry = useCallback((clientKey: string) => {
    const p = pending.find((x) => x.clientKey === clientKey);
    if (!p) return;
    setPending((list) => list.map((x) => (x.clientKey === clientKey ? { ...x, state: "sending" } : x)));
    void post(p, p.replyTo?.id);
  }, [pending, post]);

  const edit = useCallback(async (id: string, body: string) => {
    const res = await api<{ message: ChatMessage }>(`/chat/messages/${id}`, { method: "PATCH", json: { body } });
    merge([res.message]);
  }, [merge]);

  const unsend = useCallback(async (id: string) => {
    await api(`/chat/messages/${id}`, { method: "DELETE" });
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, deleted: true, body: null, media: [], reactions: [] } : m)));
  }, []);

  const react = useCallback(async (id: string, emoji: string) => {
    // Shown at once: a reaction that waits for a round trip feels broken.
    setMessages((list) => list.map((m) => {
      if (m.id !== id) return m;
      const mine = m.reactions.find((r) => r.userId === myId);
      const others = m.reactions.filter((r) => r.userId !== myId);
      return { ...m, reactions: mine?.emoji === emoji ? others : [...others, { userId: myId, emoji }] };
    }));
    await api(`/chat/messages/${id}/reactions`, { method: "POST", json: { emoji } }).catch(() => {});
  }, [myId]);

  const lastTyping = useRef(0);
  const typing = useCallback(() => {
    if (Date.now() - lastTyping.current < 3500) return;
    lastTyping.current = Date.now();
    void api("/chat/typing", { method: "POST" }).catch(() => {});
  }, []);

  return { messages, pending, partner, loading, hasMore, offline, send, retry, edit, unsend, react, typing, loadOlder };
}
