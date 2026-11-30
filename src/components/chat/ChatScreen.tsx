"use client";

import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, Loader2, Phone, Video } from "lucide-react";
import { ActionSheet, type Action } from "@/components/chat/ActionSheet";
import { Bubble } from "@/components/chat/Bubble";
import { ChatHeader, DayChip, TypingBubble } from "@/components/chat/ChatHeader";
import { Composer } from "@/components/chat/Composer";
import { MediaGrid } from "@/components/chat/MediaGrid";
import { dayLabel, grouped, presence, sameDay } from "@/components/chat/time";
import type { TickState } from "@/components/chat/Ticks";
import { Lightbox, type LightboxItem } from "@/components/ui/Lightbox";
import { useChat } from "@/hooks/useChat";
import { api } from "@/lib/api";
import { startCall } from "@/lib/call";
import { uploadMedia } from "@/lib/upload";
import { mediaLabel } from "@/lib/chat-source";
import type { ChatMessage, MediaRef } from "@/lib/types";

type Props = { me: { id: string; displayName: string }; partner: { id: string; displayName: string; avatarId?: string | null } | null };

export function ChatScreen({ me, partner }: Props) {
  const chat = useChat(me.id);
  const scroller = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [acting, setActing] = useState<ChatMessage | null>(null);
  const [viewer, setViewer] = useState<{ items: LightboxItem[]; index: number } | null>(null);
  const [uploads, setUploads] = useState<{ name: string; progress: number }[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const name = (id: string) => (id === me.id ? "You" : partner?.displayName ?? "Them");

  const flash = useCallback((t: string) => {
    setToast(t);
    window.setTimeout(() => setToast(null), 2200);
  }, []);

  // Stick to the bottom while you're there, as any messenger does.
  const count = chat.messages.length + chat.pending.length + (chat.partner.typing ? 1 : 0);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && atBottom) el.scrollTop = el.scrollHeight;
  }, [count, atBottom, chat.loading]);

  // The keyboard opening shrinks the viewport; keep the newest message in view.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => {
      const el = scroller.current;
      if (el && atBottom) el.scrollTop = el.scrollHeight;
    };
    vv.addEventListener("resize", onResize);
    return () => vv.removeEventListener("resize", onResize);
  }, [atBottom]);

  function tick(m: ChatMessage): TickState {
    if (m.seq <= chat.partner.readSeq) return "read";
    if (m.seq <= chat.partner.deliveredSeq) return "delivered";
    return "sent";
  }

  async function sendFiles(files: File[]) {
    setUploads(files.map((f) => ({ name: f.name, progress: 0 })));
    const done: MediaRef[] = [];
    for (const [i, f] of files.entries()) {
      try {
        done.push(await uploadMedia(f, (p) => setUploads((u) => u.map((x, j) => (j === i ? { ...x, progress: p } : x)))));
      } catch (e) {
        flash(e instanceof Error ? e.message : "Upload failed");
      }
    }
    setUploads([]);
    if (done.length) chat.send(null, done, replyTo);
    setReplyTo(null);
  }

  async function sendVoice(blob: Blob) {
    setUploads([{ name: "Voice note", progress: 0 }]);
    try {
      const ref = await uploadMedia(blob, (p) => setUploads([{ name: "Voice note", progress: p }]));
      chat.send(null, [ref], replyTo);
      setReplyTo(null);
    } catch {
      flash("The voice note didn't upload.");
    }
    setUploads([]);
  }

  const actions = useMemo<Action[]>(() => {
    const m = acting;
    if (!m) return [];
    const list: Action[] = [{ label: "Reply", icon: "reply", run: () => setReplyTo(m) }];
    if (m.body) {
      const text = m.body;
      list.push({ label: "Copy", icon: "copy", run: () => { void navigator.clipboard?.writeText(text); flash("Copied"); } });
    }
    const visual = m.media.filter((x) => !x.mime.startsWith("audio/"));
    if (visual.length) {
      list.push({
        label: "Save to gallery",
        icon: "gallery",
        run: async () => {
          await api("/gallery", { method: "POST", json: { mediaIds: visual.map((x) => x.id), album: "From chat" } }).catch(() => {});
          flash("Saved to gallery 💾");
        },
      });
    }
    if (m.authorId === me.id && m.body && Date.now() - new Date(m.createdAt).getTime() < 15 * 60_000) {
      list.push({ label: "Edit", icon: "edit", run: () => { setEditing(m); setReplyTo(null); } });
    }
    if (m.authorId === me.id) {
      list.push({ label: "Unsend for both of us", icon: "delete", danger: true, run: () => void chat.unsend(m.id) });
    }
    return list;
  }, [acting, chat, me.id, flash]);

  const rows = chat.messages;

  return (
    <div className="az-wallpaper fixed inset-0 z-[55] flex flex-col">
      <ChatHeader
        name={partner?.displayName ?? "Waiting for them"}
        avatarId={partner?.avatarId}
        status={chat.offline ? "connecting..." : presence(chat.partner.lastActiveAt, chat.partner.typing)}
        right={
          partner && (
            <>
              <button type="button" aria-label="Video call" onClick={() => startCall("video")} className="grid size-10 place-items-center rounded-full text-accent"><Video size={22} /></button>
              <button type="button" aria-label="Voice call" onClick={() => startCall("audio")} className="grid size-10 place-items-center rounded-full text-accent"><Phone size={20} /></button>
            </>
          )
        }
      />

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 80);
        }}
        className="flex-1 overflow-y-auto overscroll-contain px-3 pb-2"
      >
        <div className="mx-auto flex max-w-2xl flex-col">
          {chat.loading && <div className="grid place-items-center py-10 text-ink-muted"><Loader2 className="animate-spin" /></div>}
          {chat.hasMore && (
            <button type="button" onClick={() => void chat.loadOlder()} className="mx-auto my-3 rounded-full bg-surface px-4 py-1.5 text-label-lg text-accent shadow-sm">
              Load earlier messages
            </button>
          )}
          {!chat.loading && rows.length === 0 && (
            <div className="mx-auto my-10 max-w-xs rounded-2xl bg-amber-50 px-4 py-3 text-center text-body-sm text-amber-800 shadow-sm">
              🔒 Just the two of you here. Say hi 👋
            </div>
          )}
          {rows.map((m, i) => {
            const prev = rows[i - 1];
            const newDay = !prev || !sameDay(prev.createdAt, m.createdAt);
            const mine = m.authorId === me.id;
            return (
              <Fragment key={m.id}>
                {newDay && <DayChip label={dayLabel(m.createdAt)} />}
                {m.deleted ? (
                  <div className={"mt-2.5 flex " + (mine ? "justify-end" : "justify-start")}>
                    <span className="rounded-[1.15rem] bg-surface/70 px-3 py-2 text-body-sm italic text-ink-muted">
                      🚫 {mine ? "You unsent a message" : "This message was unsent"}
                    </span>
                  </div>
                ) : (
                  <Bubble
                    mine={mine}
                    grouped={!newDay && grouped(prev, m)}
                    body={m.body}
                    createdAt={m.createdAt}
                    edited={Boolean(m.editedAt)}
                    tick={mine ? tick(m) : undefined}
                    replyTo={m.replyTo ? { authorName: name(m.replyTo.authorId), excerpt: m.replyTo.excerpt, mine: m.replyTo.authorId === me.id, thumb: m.replyTo.mediaId ? `/api/v1/media/${m.replyTo.mediaId}` : null } : null}
                    via={m.via}
                    reactions={m.reactions.map((r) => ({ emoji: r.emoji, mine: r.userId === me.id }))}
                    onReply={() => setReplyTo(m)}
                    onActions={() => setActing(m)}
                  >
                    {m.media.length > 0 && (
                      <MediaGrid
                        media={m.media}
                        onOpen={(index) =>
                          setViewer({
                            items: m.media.filter((x) => !x.mime.startsWith("audio/")).map((x) => ({ url: x.url, mime: x.mime })),
                            index,
                          })
                        }
                      />
                    )}
                  </Bubble>
                )}
              </Fragment>
            );
          })}
          {chat.pending.map((p) => (
            <Bubble
              key={p.clientKey}
              mine
              grouped={false}
              body={p.body}
              createdAt={p.createdAt}
              tick={p.state}
              replyTo={p.replyTo ? { authorName: name(p.replyTo.authorId), excerpt: p.replyTo.excerpt, mine: p.replyTo.authorId === me.id, thumb: p.replyTo.mediaId ? `/api/v1/media/${p.replyTo.mediaId}` : null } : null}
              onRetry={() => chat.retry(p.clientKey)}
            >
              {p.media.length > 0 && <MediaGrid media={p.media} onOpen={() => {}} />}
            </Bubble>
          ))}
          {chat.partner.typing && <TypingBubble />}
        </div>
      </div>

      {!atBottom && (
        <button
          type="button"
          aria-label="Scroll to newest"
          onClick={() => scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" })}
          className="absolute bottom-28 right-4 grid size-10 place-items-center rounded-full bg-surface text-ink-secondary shadow-md"
        >
          <ArrowDown size={20} />
        </button>
      )}
      {toast && (
        <div className="ll-rise absolute bottom-28 left-1/2 -translate-x-1/2 rounded-full bg-dawn-900 px-4 py-2 text-body-sm text-white shadow-lg">{toast}</div>
      )}

      <div className="mx-auto w-full max-w-2xl shrink-0 pb-safe">
        {uploads.length > 0 && (
          <div className="mx-3 mb-1 flex flex-col gap-1 rounded-2xl bg-surface px-3 py-2 shadow-sm">
            {uploads.map((u, i) => (
              <div key={i} className="flex items-center gap-2 text-body-sm">
                <span className="w-28 truncate text-ink-secondary">{u.name}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-high">
                  <span className="block h-full bg-accent transition-[width]" style={{ width: `${u.progress * 100}%` }} />
                </span>
              </div>
            ))}
          </div>
        )}
        <Composer
          onSend={(text) => {
            if (editing) {
              void chat.edit(editing.id, text).catch(() => flash("Couldn't edit that."));
              setEditing(null);
            } else {
              chat.send(text, [], replyTo);
              setReplyTo(null);
            }
          }}
          onFiles={(f) => void sendFiles(f)}
          onVoice={(b) => void sendVoice(b)}
          onTyping={chat.typing}
          initialText={editing?.body ?? undefined}
          banner={
            editing
              ? { title: "Editing", text: editing.body ?? "", onCancel: () => setEditing(null) }
              : replyTo
                ? {
                    title: `Replying to ${name(replyTo.authorId)}`,
                    text: replyTo.body ?? mediaLabel(replyTo.media.map((x) => x.mime)),
                    image: replyTo.media.find((x) => x.mime.startsWith("image/"))?.url,
                    onCancel: () => setReplyTo(null),
                  }
                : null
          }
        />
      </div>

      <ActionSheet
        open={acting !== null}
        onClose={() => setActing(null)}
        myReaction={acting?.reactions.find((r) => r.userId === me.id)?.emoji}
        onReact={(e) => acting && void chat.react(acting.id, e)}
        actions={actions}
      />
      {viewer && <Lightbox items={viewer.items} index={viewer.index} onClose={() => setViewer(null)} />}
    </div>
  );
}
