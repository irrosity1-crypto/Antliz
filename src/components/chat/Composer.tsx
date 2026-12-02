"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Camera, Mic, Paperclip, SendHorizontal, Smile, Trash2, X, Keyboard } from "lucide-react";
import { CameraSheet } from "@/components/chat/CameraSheet";
import { EmojiPicker } from "@/components/chat/EmojiPicker";
import { MediaPreview, ViewOnceToggle } from "@/components/chat/MediaPreview";
import { useRecorder } from "@/hooks/useRecorder";
import { suspendAutoLock } from "@/lib/lock-suspend";
import { haptics } from "@/motion/haptics";

type Props = {
  onSend: (text: string) => void;
  /** viewOnce is only ever true where offerViewOnce is set. */
  onFiles?: (files: File[], viewOnce: boolean) => void;
  onVoice?: (blob: Blob, viewOnce: boolean) => void;
  /** Offer the "1" (view once) next to Send on photos, videos and voice notes. */
  offerViewOnce?: boolean;
  onTyping?: () => void;
  /** Reply or edit banner above the field. */
  banner?: { title: string; text: string; image?: string; onCancel: () => void } | null;
  /** Prefills the field (editing). */
  initialText?: string;
  extra?: ReactNode;
  accept?: string;
  dark?: boolean;
  placeholder?: string;
};

export function Composer(p: Props) {
  const [text, setText] = useState("");
  const [emoji, setEmoji] = useState(false);
  const [camera, setCamera] = useState(false);
  const [picked, setPicked] = useState<File[] | null>(null);
  const [voiceOnce, setVoiceOnce] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const rec = useRecorder();

  useEffect(() => {
    if (p.initialText !== undefined) {
      setText(p.initialText);
      field.current?.focus();
    }
  }, [p.initialText]);

  useEffect(() => {
    if (p.banner) field.current?.focus();
  }, [p.banner]);

  // Grow with the text, up to about six lines.
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`;
  }, [text]);

  function send() {
    const t = text.trim();
    if (!t) return;
    haptics.tap();
    p.onSend(t);
    setText("");
    field.current?.focus();
  }

  function insert(e: string) {
    const el = field.current;
    const at = el?.selectionStart ?? text.length;
    const next = text.slice(0, at) + e + text.slice(el?.selectionEnd ?? at);
    setText(next);
    requestAnimationFrame(() => el?.setSelectionRange(at + e.length, at + e.length));
  }

  const surface = p.dark ? "bg-nebula-800 text-white" : "bg-surface text-ink";

  return (
    <div className="flex flex-col gap-2 px-2 pb-2 pt-1">
      {p.banner && (
        <div className={`ll-rise flex items-center gap-3 rounded-2xl px-3 py-2 ${surface}`}>
          <div className="flex min-w-0 flex-1 flex-col border-l-4 border-accent pl-2.5">
            <span className="text-label-lg text-accent">{p.banner.title}</span>
            <span className="truncate text-body-sm opacity-75">{p.banner.text}</span>
          </div>
          {p.banner.image && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={p.banner.image} alt="" className="size-11 shrink-0 rounded-lg object-cover" />
          )}
          <button type="button" aria-label="Cancel" onClick={p.banner.onCancel} className="grid size-8 place-items-center rounded-full opacity-70"><X size={18} /></button>
        </div>
      )}
      {p.extra}
      <div className="flex items-end gap-2">
        {rec.recording ? (
          <div className={`flex h-12 flex-1 items-center gap-3 rounded-full px-4 shadow-sm ${surface}`}>
            <span className="size-2.5 animate-pulse rounded-full bg-error" />
            <span className="flex-1 text-body-md tabular-nums">
              {Math.floor(rec.seconds / 60)}:{String(rec.seconds % 60).padStart(2, "0")} recording
            </span>
            {p.offerViewOnce && <ViewOnceToggle on={voiceOnce} onChange={setVoiceOnce} size={22} />}
            <button type="button" aria-label="Discard" onClick={() => { setVoiceOnce(false); void rec.stop(false); }} className="text-error"><Trash2 size={20} /></button>
          </div>
        ) : (
          <div className={`flex min-h-12 flex-1 items-end rounded-[1.5rem] shadow-sm ${surface}`}>
            <button type="button" aria-label={emoji ? "Keyboard" : "Emoji"} onClick={() => { setEmoji(!emoji); if (emoji) field.current?.focus(); }} className="grid size-12 shrink-0 place-items-center opacity-60">
              {emoji ? <Keyboard size={22} /> : <Smile size={22} />}
            </button>
            <textarea
              ref={field}
              rows={1}
              value={text}
              placeholder={p.placeholder ?? "Message"}
              onChange={(e) => { setText(e.target.value); p.onTyping?.(); }}
              onFocus={() => setEmoji(false)}
              onKeyDown={(e) => {
                // Enter sends on a laptop; on a phone the return key makes a new line.
                if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(pointer: fine)").matches) {
                  e.preventDefault();
                  send();
                }
              }}
              className="max-h-[150px] flex-1 resize-none bg-transparent py-3 text-body-lg placeholder:opacity-50 focus:outline-none"
            />
            {p.onFiles && (
              <>
                <input
                  ref={files}
                  type="file"
                  multiple
                  hidden
                  accept={p.accept ?? "image/*,video/*"}
                  onChange={(e) => {
                    suspendAutoLock(0);
                    const list = [...(e.target.files ?? [])];
                    if (list.length) setPicked(list);
                    e.target.value = "";
                  }}
                />
                <button type="button" aria-label="Attach photos or videos" onClick={() => { suspendAutoLock(90_000); files.current?.click(); }} className="grid size-12 shrink-0 place-items-center opacity-60">
                  <Paperclip size={21} />
                </button>
                <button type="button" aria-label="Take a photo or video" onClick={() => { haptics.tap(); suspendAutoLock(15_000); setCamera(true); }} className="grid size-12 shrink-0 place-items-center opacity-60">
                  <Camera size={21} />
                </button>
              </>
            )}
          </div>
        )}
        {text.trim() || !p.onVoice ? (
          <button type="button" aria-label="Send" onClick={send} className="grid size-12 shrink-0 place-items-center rounded-full bg-gradient-to-tr from-accent to-accent-bright text-on-accent shadow-md transition-transform active:scale-90">
            <SendHorizontal size={20} />
          </button>
        ) : rec.recording ? (
          <button type="button" aria-label="Send voice note" onClick={async () => { const once = voiceOnce; setVoiceOnce(false); const b = await rec.stop(true); if (b) p.onVoice!(b, once); }} className="grid size-12 shrink-0 place-items-center rounded-full bg-gradient-to-tr from-accent to-accent-bright text-on-accent shadow-md">
            <SendHorizontal size={20} />
          </button>
        ) : (
          <button type="button" aria-label="Record a voice note" onClick={() => { haptics.tap(); suspendAutoLock(15_000); void rec.start(); }} className="grid size-12 shrink-0 place-items-center rounded-full bg-gradient-to-tr from-accent to-accent-bright text-on-accent shadow-md transition-transform active:scale-90">
            <Mic size={20} />
          </button>
        )}
      </div>
      {rec.error && <p className="px-3 text-body-sm text-error">{rec.error}</p>}
      {emoji && <EmojiPicker onPick={insert} dark={p.dark} />}
      {camera && p.onFiles && <CameraSheet offerViewOnce={p.offerViewOnce} onClose={() => setCamera(false)} onCapture={(f, once) => p.onFiles!([f], once)} />}
      {picked && p.onFiles && (
        <MediaPreview
          files={picked}
          offerViewOnce={p.offerViewOnce}
          onCancel={() => setPicked(null)}
          onSend={(once) => { p.onFiles!(picked, once); setPicked(null); }}
        />
      )}
    </div>
  );
}
