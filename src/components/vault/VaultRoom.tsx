"use client";

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { EyeOff, KeyRound, Lock, Siren, Timer, X } from "lucide-react";
import { ActionSheet, type Action } from "@/components/chat/ActionSheet";
import { Bubble } from "@/components/chat/Bubble";
import { ChatHeader, DayChip, TypingBubble } from "@/components/chat/ChatHeader";
import { Composer } from "@/components/chat/Composer";
import { dayLabel, grouped, presence, sameDay } from "@/components/chat/time";
import { mediaLabel } from "@/lib/chat-source";
import { Sheet } from "@/components/ui/Sheet";
import { openSealed, VaultMediaTile } from "@/components/vault/VaultMedia";
import { useVault, type Plain } from "@/hooks/useVault";
import { ApiError, api } from "@/lib/api";
import { decryptMeta, rewrapVault, type FileMeta } from "@/lib/vault-crypto";

type Props = { cryptoKey: CryptoKey; me: { id: string; displayName: string }; partnerName: string; partnerAvatarId?: string | null; onLock: () => void };

/**
 * The inside of the vault: a dark, end-to-end encrypted chat for the things
 * that are only for each other. Same feel as the main chat, but every byte the
 * server holds is ciphertext.
 */
export function VaultRoom({ cryptoKey, me, partnerName, partnerAvatarId, onLock }: Props) {
  const router = useRouter();
  const vault = useVault(cryptoKey, me.id, onLock);
  const scroller = useRef<HTMLDivElement>(null);
  const [acting, setActing] = useState<Plain | null>(null);
  const [replyTo, setReplyTo] = useState<Plain | null>(null);
  // File types of media that's being quoted in a reply, decrypted from the small sealed metadata only.
  const [mimes, setMimes] = useState<Record<string, string>>({});
  const [viewer, setViewer] = useState<{ src: string; meta: FileMeta; consumeId?: string } | null>(null);
  const [menu, setMenu] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [hiddenNow, setHiddenNow] = useState(false);
  const [shielded, setShielded] = useState(false);

  const flash = (t: string) => {
    setToast(t);
    window.setTimeout(() => setToast(null), 2500);
  };

  // A screen that's being switched away from shows nothing in the app switcher.
  useEffect(() => {
    const onVis = () => setHiddenNow(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // A web page can't block screenshots the way a native app can, so a view-once
  // photo or video goes dark whenever the window loses focus (desktop snipping
  // tools, switching apps), on Print Screen, and when printing.
  const isOnce = Boolean(viewer?.consumeId);
  useEffect(() => {
    if (!isOnce) return;
    let timer = 0;
    const away = () => setShielded(true);
    const back = () => setShielded(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "PrintScreen") return;
      setShielded(true);
      void navigator.clipboard?.writeText("").catch(() => {});
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setShielded(!document.hasFocus()), 1500);
    };
    window.addEventListener("blur", away);
    window.addEventListener("focus", back);
    window.addEventListener("beforeprint", away);
    window.addEventListener("afterprint", back);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("blur", away);
      window.removeEventListener("focus", back);
      window.removeEventListener("beforeprint", away);
      window.removeEventListener("afterprint", back);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      setShielded(false);
    };
  }, [isOnce]);

  const byId = useMemo(() => new Map(vault.messages.map((m) => [m.id, m])), [vault.messages]);

  useEffect(() => {
    const quoted = vault.messages.flatMap((m) => (m.replyToId ? [byId.get(m.replyToId)] : []));
    if (replyTo) quoted.push(replyTo);
    for (const q of quoted) {
      const ref = q?.media[0];
      if (!ref || mimes[ref.id]) continue;
      void decryptMeta(cryptoKey, ref.metaCipher, ref.metaIv)
        .then((meta) => setMimes((all) => ({ ...all, [ref.id]: meta.mime })))
        .catch(() => {});
    }
  }, [vault.messages, byId, replyTo, cryptoKey, mimes]);

  function excerpt(m: Plain | undefined): string {
    if (!m || m.deleted || m.hidden) return "Deleted message";
    if (m.viewOnce) return "⏱ View once";
    if (m.text) return m.text;
    const mime = m.media[0] && mimes[m.media[0].id];
    return mime ? mediaLabel(m.media.map(() => mime)) : "📎 Media";
  }

  const who = (id: string) => (id === me.id ? "You" : partnerName);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [vault.messages.length, vault.partner.typing]);

  function panic() {
    onLock();
    router.replace("/home");
  }

  async function openViewOnce(m: Plain) {
    try {
      const ref = m.media[0];
      if (!ref) return;
      const meta = await decryptMeta(cryptoKey, ref.metaCipher, ref.metaIv);
      const src = await openSealed(cryptoKey, ref, meta);
      setViewer({ src, meta, consumeId: m.id });
    } catch {
      flash("That one is gone.");
    }
  }

  function closeViewer() {
    if (viewer?.consumeId) {
      void vault.consume(viewer.consumeId);
      URL.revokeObjectURL(viewer.src);
    }
    setViewer(null);
  }

  const actions = useMemo<Action[]>(() => {
    const m = acting;
    if (!m) return [];
    if (m.deleted) return [{ label: "Delete for me", icon: "delete", danger: true, run: () => void vault.hide(m.id).catch(() => flash("Couldn't delete it.")) }];
    const list: Action[] = [{ label: "Reply", icon: "reply", run: () => setReplyTo(m) }];
    if (m.text) {
      const text = m.text;
      list.push({ label: "Copy", icon: "copy", run: () => { void navigator.clipboard?.writeText(text); flash("Copied"); } });
    }
    list.push({
      label: "Delete for me",
      icon: "delete",
      danger: true,
      run: () => { if (replyTo?.id === m.id) setReplyTo(null); void vault.hide(m.id).catch(() => flash("Couldn't delete it.")); },
    });
    if (m.authorId === me.id) {
      list.push({
        label: "Delete for both of us",
        icon: "delete",
        danger: true,
        run: () => { if (replyTo?.id === m.id) setReplyTo(null); void vault.unsend(m.id).catch(() => flash("Couldn't delete it.")); },
      });
    }
    return list;
  }, [acting, me.id, vault, replyTo]);

  const rows = useMemo(() => vault.messages.filter((m) => !m.hidden), [vault.messages]);

  return (
    <div className="ll-night fixed inset-0 z-[55] flex flex-col bg-[var(--ll-bg)] text-white">
      <ChatHeader
        dark
        name={`${partnerName} · Vault`}
        avatarId={partnerAvatarId}
        status={presence(vault.partner.lastActiveAt, vault.partner.typing)}
        right={
          <>
            <button type="button" onClick={() => setMenu(true)} aria-label="Vault settings" className="grid size-10 place-items-center rounded-full text-white/70"><KeyRound size={20} /></button>
            <button type="button" onClick={panic} aria-label="Panic: lock and leave" className="grid size-10 place-items-center rounded-full bg-flame-600 text-white"><Siren size={18} /></button>
          </>
        }
      />

      <div ref={scroller} className={"flex-1 overflow-y-auto overscroll-contain px-3 pb-2 transition-[filter] " + (hiddenNow ? "blur-2xl" : "")}>
        <div className="mx-auto flex max-w-2xl flex-col">
          <div className="mx-auto my-4 max-w-xs rounded-2xl bg-white/5 px-4 py-3 text-center text-body-sm text-white/60">
            🔐 Messages here are end-to-end encrypted. They lock the moment you leave.
          </div>
          {rows.map((m, i) => {
            const prev = rows[i - 1];
            const newDay = !prev || !sameDay(prev.createdAt, m.createdAt);
            const mine = m.authorId === me.id;
            if (m.deleted) {
              return (
                <Fragment key={m.id}>
                  {newDay && <DayChip dark label={dayLabel(m.createdAt)} />}
                  <div className={"mt-2.5 flex " + (mine ? "justify-end" : "justify-start")}>
                    <button type="button" onClick={() => setActing(m)} onContextMenu={(e) => { e.preventDefault(); setActing(m); }} className="rounded-[1.15rem] bg-white/5 px-3 py-2 text-body-sm italic text-white/50">🔥 Destroyed</button>
                  </div>
                </Fragment>
              );
            }
            return (
              <Fragment key={m.id}>
                {newDay && <DayChip dark label={dayLabel(m.createdAt)} />}
                <Bubble
                  dark
                  mine={mine}
                  grouped={!newDay && grouped(prev, m)}
                  body={m.viewOnce ? null : m.text}
                  createdAt={m.createdAt}
                  tick={mine ? (m.seq <= vault.partner.readSeq ? "read" : "sent") : undefined}
                  replyTo={m.replyToId ? { authorName: who(byId.get(m.replyToId)?.authorId ?? ""), excerpt: excerpt(byId.get(m.replyToId)), mine: byId.get(m.replyToId)?.authorId === me.id } : null}
                  onReply={() => setReplyTo(m)}
                  onActions={() => setActing(m)}
                >
                  {m.viewOnce ? (
                    mine || m.consumed ? (
                      <span className="flex items-center gap-2 px-1 py-1 text-body-md text-white/70">
                        <Timer size={18} /> View once · {m.consumed ? "Opened" : mine ? "Not opened yet" : "Opened"}
                      </span>
                    ) : (
                      <button type="button" onClick={(e) => { e.stopPropagation(); void openViewOnce(m); }} className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2.5 text-body-md">
                        <Timer size={18} className="text-flame-300" /> View once · tap to open
                      </button>
                    )
                  ) : (
                    m.media.length > 0 && (
                      <span className="flex flex-col gap-1">
                        {m.media.map((ref) => (
                          <VaultMediaTile key={ref.id} cryptoKey={cryptoKey} media={ref} onOpen={(src, meta) => setViewer({ src, meta })} />
                        ))}
                      </span>
                    )
                  )}
                </Bubble>
              </Fragment>
            );
          })}
          {vault.partner.typing && <TypingBubble dark />}
        </div>
      </div>

      {toast && <div className="ll-rise absolute bottom-32 left-1/2 -translate-x-1/2 rounded-full bg-white px-4 py-2 text-body-sm text-dawn-900 shadow-lg">{toast}</div>}

      <div className="mx-auto w-full max-w-2xl shrink-0 pb-safe">
        {vault.busy && <p className="px-4 pb-1 text-body-sm text-white/60">{vault.busy}</p>}
        <Composer
          dark
          placeholder="Private message"
          accept="image/*,video/*"
          onTyping={vault.typing}
          banner={replyTo ? { title: `Replying to ${who(replyTo.authorId)}`, text: excerpt(replyTo), onCancel: () => setReplyTo(null) } : null}
          onSend={(text) => {
            void vault.sendText(text, replyTo?.id).catch(() => flash("Not sent. Try again."));
            setReplyTo(null);
          }}
          offerViewOnce
          onFiles={(files, viewOnce) => {
            // A view-once message opens a single item, so each one goes on its own.
            const batches = viewOnce ? files.map((f) => [f]) : [files];
            const reply = replyTo?.id;
            setReplyTo(null);
            void (async () => {
              for (const batch of batches) await vault.sendFiles(batch, viewOnce, reply);
            })().catch((e) => flash(e instanceof Error ? e.message : "Upload failed."));
          }}
          onVoice={(blob, viewOnce) => {
            const file = new File([blob], "voice", { type: blob.type });
            void vault.sendFiles([file], viewOnce, replyTo?.id).catch(() => flash("Voice note failed."));
            setReplyTo(null);
          }}
        />
      </div>

      <ActionSheet open={acting !== null} onClose={() => setActing(null)} actions={actions} />

      <Sheet open={menu} onClose={() => setMenu(false)} label="Vault settings">
        <VaultSettings cryptoKey={cryptoKey} onDone={(msg) => { setMenu(false); flash(msg); }} onLock={onLock} />
      </Sheet>

      {viewer && (
        <div className="ll-fade fixed inset-0 z-[80] flex flex-col bg-black" onContextMenu={(e) => e.preventDefault()}>
          <div className="flex items-center justify-between p-3 pt-safe">
            <button type="button" onClick={closeViewer} aria-label="Close" className="grid size-11 place-items-center rounded-full bg-white/10"><X /></button>
            {viewer.consumeId && <span className="flex items-center gap-1.5 text-body-sm text-white/70"><EyeOff size={15} /> Disappears when you close it</span>}
            <span className="size-11" />
          </div>
          <div
            className={
              "relative flex flex-1 items-center justify-center p-2 " +
              (isOnce ? "select-none [-webkit-touch-callout:none] print:hidden " : "") +
              (hiddenNow ? "blur-2xl" : "")
            }
          >
            {isOnce && (hiddenNow || shielded) ? (
              <p className="flex items-center gap-2 text-body-md text-white/60"><EyeOff size={18} /> Hidden while you&apos;re away</p>
            ) : viewer.meta.mime.startsWith("audio/") ? (
              <div className="flex flex-col items-center gap-6 text-white">
                <span className="az-emoji text-7xl">🎤</span>
                <audio src={viewer.src} controls autoPlay controlsList="nodownload" className="w-72" />
                {viewer.consumeId && <p className="text-body-sm text-white/60">Plays once. Gone when you close it.</p>}
              </div>
            ) : viewer.meta.mime.startsWith("video/") ? (
              <video
                src={viewer.src}
                controls
                autoPlay
                playsInline
                controlsList="nodownload noremoteplayback"
                disablePictureInPicture={isOnce}
                disableRemotePlayback={isOnce}
                className="max-h-full max-w-full"
              />
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={viewer.src} alt="" draggable={false} className={"max-h-full max-w-full select-none object-contain " + (isOnce ? "pointer-events-none" : "")} />
            )}
            {isOnce && !(hiddenNow || shielded) && <Watermark name={me.displayName} />}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Repeating name + date over a view-once photo or video, so any capture shows
 * who opened it. A web page can't tell when a phone takes a screenshot, so it
 * can't appear only then; instead it's faint enough to ignore while watching
 * but still in the pixels of a screenshot or screen recording.
 */
function Watermark({ name }: { name: string }) {
  const label = `${name} · ${new Date().toLocaleDateString()}`;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -inset-1/2 flex -rotate-[24deg] flex-col justify-center gap-16">
        {Array.from({ length: 14 }, (_, row) => (
          <p key={row} className={"whitespace-nowrap text-body-md font-semibold text-white/[0.05] " + (row % 2 ? "pl-24" : "")}>
            {Array.from({ length: 8 }, () => label).join("      ")}
          </p>
        ))}
      </div>
    </div>
  );
}

function VaultSettings({ cryptoKey, onDone, onLock }: { cryptoKey: CryptoKey; onDone: (msg: string) => void; onLock: () => void }) {
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  async function change(e: React.FormEvent) {
    e.preventDefault();
    if (next.length < 8) return setError("Use at least 8 characters.");
    if (next !== again) return setError("They don't match.");
    setWorking(true);
    try {
      await api("/vault/password", { method: "POST", json: await rewrapVault(cryptoKey, next) });
      onDone("Vault password changed. Tell them the new one in person 🤫");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't change it.");
    } finally {
      setWorking(false);
    }
  }

  const field = "w-full rounded-2xl bg-surface-low px-4 py-3 text-body-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent";
  return (
    <form onSubmit={change} className="flex flex-col gap-3 p-3">
      <h2 className="flex items-center gap-2 text-title-md text-ink"><KeyRound size={18} /> Change vault password</h2>
      <p className="text-body-sm text-ink-secondary">Nothing is re-encrypted; the vault key is simply re-sealed under the new password. You both use the same one.</p>
      <input className={field} type="password" placeholder="New vault password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
      <input className={field} type="password" placeholder="Again" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
      {error && <p className="text-body-sm text-error">{error}</p>}
      <button type="submit" disabled={working} className="rounded-full bg-gradient-to-tr from-accent to-accent-bright px-5 py-3 font-semibold text-on-accent disabled:opacity-50">
        {working ? "Sealing..." : "Change password"}
      </button>
      <button type="button" onClick={onLock} className="flex items-center justify-center gap-2 rounded-full bg-surface-low px-5 py-3 font-semibold text-ink">
        <Lock size={16} /> Lock now
      </button>
    </form>
  );
}
