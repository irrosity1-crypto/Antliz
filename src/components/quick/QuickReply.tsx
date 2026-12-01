"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Loader2, MessageCircle, Send } from "lucide-react";
import { AudioNote } from "@/components/chat/AudioNote";
import { api } from "@/lib/api";
import type { ChatMessage } from "@/lib/types";

export function QuickReply({ message, myId, partnerName, autoPlay, focusReply }: {
  message: ChatMessage;
  myId: string;
  partnerName: string;
  autoPlay: boolean;
  focusReply: boolean;
}) {
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const input = useRef<HTMLTextAreaElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const voice = message.media.find((m) => m.mime.startsWith("audio/"));
  const photos = message.media.filter((m) => m.mime.startsWith("image/"));
  const mine = message.authorId === myId;

  useEffect(() => {
    // Seeing it here counts as reading it, same as in the chat.
    void api("/chat/read", { method: "POST", json: { seq: message.seq } }).catch(() => {});
    if (focusReply) input.current?.focus();
    // Phones may block sound that wasn't started by a tap; the button is right there if so.
    if (autoPlay) box.current?.querySelector("audio")?.play().catch(() => {});
  }, [autoPlay, focusReply, message.seq]);

  async function send() {
    const body = text.trim();
    if (!body || state === "sending") return;
    setState("sending");
    try {
      await api("/chat/messages", {
        method: "POST",
        json: { body, replyToId: message.id, clientKey: `quick-${Date.now()}-${Math.random().toString(36).slice(2, 10)}` },
      });
      setText("");
      setState("sent");
    } catch {
      setState("error");
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-5 px-4 py-10 pt-safe">
      <p className="text-label-md uppercase text-ink-muted">💬 {mine ? "You" : partnerName}</p>

      <div ref={box} className="flex flex-col gap-3 rounded-3xl bg-surface p-5 shadow-sm">
        {message.deleted ? (
          <p className="text-body-md italic text-ink-muted">This message was unsent.</p>
        ) : (
          <>
            {photos.map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p.id} src={p.url} alt="" className="max-h-72 w-full rounded-2xl object-cover" />
            ))}
            {voice && <AudioNote src={voice.url} />}
            {message.body && <p className="whitespace-pre-wrap text-body-lg text-ink">{message.body}</p>}
          </>
        )}
      </div>

      {state === "sent" ? (
        <p className="flex items-center gap-2 text-title-md text-flame-600"><Check size={20} /> Sent 💗</p>
      ) : (
        <div className="flex items-end gap-2">
          <textarea
            ref={input}
            value={text}
            onChange={(e) => { setText(e.target.value); if (state === "error") setState("idle"); }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
            rows={2}
            placeholder={`Reply to ${partnerName}…`}
            className="min-h-12 flex-1 resize-none rounded-2xl bg-surface px-4 py-3 text-body-md text-ink shadow-sm outline-none"
          />
          <button
            type="button"
            onClick={() => void send()}
            disabled={!text.trim() || state === "sending"}
            aria-label="Send"
            className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-on-accent disabled:opacity-50"
          >
            {state === "sending" ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
          </button>
        </div>
      )}
      {state === "error" && <p className="text-body-sm text-red-600">Couldn&apos;t send. Try again?</p>}

      <Link href="/chat" className="flex items-center justify-center gap-2 text-label-lg text-ink-secondary">
        <MessageCircle size={18} /> Open the chat
      </Link>
    </main>
  );
}
