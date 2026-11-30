"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, Phone, PhoneOff, SwitchCamera, Video, VideoOff } from "lucide-react";
import { ApiError, api } from "@/lib/api";
import { createTone, fetchIceServers, gatherComplete, getMedia, type CallDto, type CallKind } from "@/lib/call";
import { haptics } from "@/motion/haptics";
import { UserAvatar } from "@/components/ui/UserAvatar";

type Phase = "idle" | "outgoing" | "incoming" | "connecting" | "active" | "ended";

const RING_TIMEOUT_MS = 45_000;

/**
 * Voice and video calls, mounted once for the whole app.
 *
 * Signalling is two database rows: the caller stores a complete offer, the
 * other phone stores a complete answer, and each polls for the other's. The
 * audio and video then travel directly between the phones over WebRTC
 * (DTLS-SRTP encrypted), through Cloudflare's relay only when a network needs it.
 */
export function CallManager({ partnerName, partnerAvatarId }: { partnerName: string; partnerAvatarId?: string | null }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [kind, setKind] = useState<CallKind>("video");
  const [incoming, setIncoming] = useState<CallDto | null>(null);
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [note, setNote] = useState("");
  const [remote, setRemote] = useState<MediaStream | null>(null);
  const [local, setLocal] = useState<MediaStream | null>(null);

  const phaseRef = useRef<Phase>("idle");
  const callIdRef = useRef<string | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localRef = useRef<MediaStream | null>(null);
  const pollRef = useRef<number | undefined>(undefined);
  const toneRef = useRef<ReturnType<typeof createTone> | null>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const remoteAudio = useRef<HTMLAudioElement>(null);
  const localVideo = useRef<HTMLVideoElement>(null);

  const go = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  const stopTone = useCallback(() => {
    toneRef.current?.stop();
    toneRef.current = null;
  }, []);

  const playTone = useCallback((t: "ring" | "ringback") => {
    toneRef.current?.stop();
    toneRef.current = createTone(t);
    toneRef.current.start();
  }, []);

  const teardown = useCallback(() => {
    stopTone();
    window.clearInterval(pollRef.current);
    pcRef.current?.getSenders().forEach((s) => s.track?.stop());
    pcRef.current?.close();
    pcRef.current = null;
    localRef.current?.getTracks().forEach((t) => t.stop());
    localRef.current = null;
    setLocal(null);
    setRemote(null);
  }, [stopTone]);

  const finish = useCallback(
    (message: string, tell: "ended" | "declined" | "missed" | null = "ended") => {
      if (phaseRef.current === "idle" || phaseRef.current === "ended") return;
      const id = callIdRef.current;
      if (id && tell) void api(`/calls/${id}/end`, { method: "POST", json: { reason: tell } }).catch(() => {});
      teardown();
      callIdRef.current = null;
      setIncoming(null);
      setNote(message);
      setStartedAt(null);
      go("ended");
      haptics.softThud();
      window.setTimeout(() => phaseRef.current === "ended" && go("idle"), 1800);
    },
    [go, teardown],
  );

  const buildPeer = useCallback(
    async (callKind: CallKind) => {
      const stream = await getMedia(callKind);
      localRef.current = stream;
      setLocal(stream);
      const pc = new RTCPeerConnection({ iceServers: await fetchIceServers() });
      pcRef.current = pc;
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      const inbound = new MediaStream();
      setRemote(inbound);
      pc.ontrack = (e) => {
        e.streams[0]?.getTracks().forEach((t) => inbound.addTrack(t));
        if (!e.streams[0]) inbound.addTrack(e.track);
        setRemote(new MediaStream(inbound.getTracks()));
      };
      let dropTimer: number | undefined;
      pc.onconnectionstatechange = () => {
        const s = pc.connectionState;
        if (s === "connected") {
          window.clearTimeout(dropTimer);
          stopTone();
          if (phaseRef.current !== "active") {
            setStartedAt(Date.now());
            go("active");
            haptics.successTick();
          }
        } else if (s === "failed") {
          finish("Call dropped");
        } else if (s === "disconnected") {
          dropTimer = window.setTimeout(() => pc.connectionState !== "connected" && finish("Call dropped"), 6000);
        }
      };
      return pc;
    },
    [finish, go, stopTone],
  );

  // Watch the call row: the answer arriving, or the other side hanging up.
  const watch = useCallback(
    (id: string, asCaller: boolean, ringingSince: number) => {
      window.clearInterval(pollRef.current);
      pollRef.current = window.setInterval(async () => {
        try {
          const { call } = await api<{ call: CallDto }>(`/calls/${id}`);
          const pc = pcRef.current;
          if (asCaller && call.answer && pc && !pc.remoteDescription) {
            go("connecting");
            stopTone();
            await pc.setRemoteDescription(JSON.parse(call.answer) as RTCSessionDescriptionInit);
          }
          if (call.status === "declined") finish(`${partnerName} declined`, null);
          else if (call.status === "missed") finish("No answer", null);
          else if (call.status === "ended") finish("Call ended", null);
          else if (asCaller && call.status === "ringing" && Date.now() - ringingSince > RING_TIMEOUT_MS) {
            finish("No answer", "missed");
          }
        } catch {
          // A missed poll is fine; the next one catches up.
        }
      }, 1200);
    },
    [finish, go, partnerName, stopTone],
  );

  const place = useCallback(
    async (callKind: CallKind) => {
      if (phaseRef.current !== "idle") return;
      setKind(callKind);
      setMuted(false);
      setCamOff(false);
      setFacing("user");
      setNote("Calling...");
      go("outgoing");
      try {
        const pc = await buildPeer(callKind);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await gatherComplete(pc);
        if ((phaseRef.current as Phase) !== "outgoing") return; // hung up while preparing
        const { call } = await api<{ call: CallDto }>("/calls", {
          method: "POST",
          json: { kind: callKind, offer: JSON.stringify(pc.localDescription) },
        });
        callIdRef.current = call.id;
        setNote("Ringing...");
        playTone("ringback");
        watch(call.id, true, Date.now());
      } catch (e) {
        const msg = e instanceof ApiError ? e.message : e instanceof DOMException && e.name === "NotAllowedError" ? "Allow the microphone and camera to call" : "Couldn't start the call";
        finish(msg, callIdRef.current ? "ended" : null);
      }
    },
    [buildPeer, finish, go, playTone, watch],
  );

  const accept = useCallback(async () => {
    const call = incoming;
    if (!call?.offer) return;
    stopTone();
    setKind(call.kind);
    setMuted(false);
    setCamOff(false);
    setFacing("user");
    setNote("Connecting...");
    go("connecting");
    callIdRef.current = call.id;
    try {
      const pc = await buildPeer(call.kind);
      await pc.setRemoteDescription(JSON.parse(call.offer) as RTCSessionDescriptionInit);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await gatherComplete(pc);
      await api(`/calls/${call.id}/answer`, { method: "POST", json: { answer: JSON.stringify(pc.localDescription) } });
      setIncoming(null);
      watch(call.id, false, Date.now());
    } catch (e) {
      finish(e instanceof DOMException && e.name === "NotAllowedError" ? "Allow the microphone and camera to answer" : "Couldn't connect", "ended");
    }
  }, [buildPeer, finish, go, incoming, stopTone, watch]);

  const decline = useCallback(() => {
    if (!incoming) return;
    callIdRef.current = incoming.id;
    finish("Declined", "declined");
  }, [finish, incoming]);

  // Calls placed from the chat header.
  useEffect(() => {
    const onCall = (e: Event) => void place((e as CustomEvent<CallKind>).detail);
    window.addEventListener("az:call", onCall);
    return () => window.removeEventListener("az:call", onCall);
  }, [place]);

  // Listen for an incoming call whenever the app is open and idle.
  useEffect(() => {
    let stop = false;
    async function check() {
      if (stop || phaseRef.current !== "idle" || document.visibilityState !== "visible") return;
      try {
        const { call } = await api<{ call: (CallDto & { callerName: string }) | null }>("/calls/incoming");
        if (call && phaseRef.current === "idle") {
          setIncoming(call);
          setKind(call.kind);
          go("incoming");
          playTone("ring");
          // Stop ringing on our side if the caller gives up.
          const id = call.id;
          window.clearInterval(pollRef.current);
          pollRef.current = window.setInterval(async () => {
            if (phaseRef.current !== "incoming") return;
            const res = await api<{ call: CallDto }>(`/calls/${id}`).catch(() => null);
            if (res && res.call.status !== "ringing") {
              stopTone();
              window.clearInterval(pollRef.current);
              setIncoming(null);
              setNote(res.call.status === "missed" ? "Missed call" : "Call ended");
              go("ended");
              window.setTimeout(() => phaseRef.current === "ended" && go("idle"), 1800);
            }
          }, 1500);
        }
      } catch {
        // Offline for a moment; try again shortly.
      }
    }
    void check();
    const timer = window.setInterval(check, 2500);
    document.addEventListener("visibilitychange", check);
    return () => {
      stop = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [go, playTone, stopTone]);

  // Hang up properly if the page is closed mid-call.
  useEffect(() => {
    const bye = () => {
      const id = callIdRef.current;
      if (id && phaseRef.current !== "idle") navigator.sendBeacon?.(`/api/v1/calls/${id}/end`, new Blob([JSON.stringify({ reason: "ended" })], { type: "application/json" }));
    };
    window.addEventListener("pagehide", bye);
    return () => window.removeEventListener("pagehide", bye);
  }, []);

  useEffect(() => {
    if (remoteVideo.current) remoteVideo.current.srcObject = remote;
    if (remoteAudio.current) remoteAudio.current.srcObject = remote;
  }, [remote, phase]);

  useEffect(() => {
    if (localVideo.current) localVideo.current.srcObject = local;
  }, [local, phase]);

  useEffect(() => {
    if (phase !== "active") return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  function toggleMute() {
    const next = !muted;
    localRef.current?.getAudioTracks().forEach((t) => (t.enabled = !next));
    setMuted(next);
  }

  function toggleCam() {
    const next = !camOff;
    localRef.current?.getVideoTracks().forEach((t) => (t.enabled = !next));
    setCamOff(next);
  }

  async function flip() {
    const pc = pcRef.current;
    const stream = localRef.current;
    if (!pc || !stream) return;
    const nextFacing = facing === "user" ? "environment" : "user";
    try {
      const fresh = await navigator.mediaDevices.getUserMedia({ video: { facingMode: nextFacing } });
      const track = fresh.getVideoTracks()[0]!;
      await pc.getSenders().find((s) => s.track?.kind === "video")?.replaceTrack(track);
      stream.getVideoTracks().forEach((t) => {
        t.stop();
        stream.removeTrack(t);
      });
      stream.addTrack(track);
      setLocal(new MediaStream(stream.getTracks()));
      setFacing(nextFacing);
    } catch {
      // Only one camera: nothing to flip to.
    }
  }

  if (phase === "idle") return null;

  const video = kind === "video";
  const elapsed = startedAt ? Math.floor((now - startedAt) / 1000) : 0;
  const clock = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
  const status =
    phase === "active" ? clock : phase === "incoming" ? `Incoming ${video ? "video" : "voice"} call` : note;
  const showRemoteVideo = video && phase === "active";

  return (
    <div className="ll-night fixed inset-0 z-[95] flex flex-col bg-[var(--ll-bg)] text-white" role="dialog" aria-label="Call" data-call-phase={phase}>
      {showRemoteVideo ? (
        <video ref={remoteVideo} autoPlay playsInline className="absolute inset-0 size-full bg-black object-cover" />
      ) : (
        <audio ref={remoteAudio} autoPlay />
      )}

      <div className={"relative flex flex-1 flex-col items-center gap-3 px-6 pt-safe " + (showRemoteVideo ? "justify-start pt-16" : "justify-center")}>
        {!showRemoteVideo && (
          <span className={"rounded-full shadow-lg " + (phase === "incoming" || phase === "outgoing" ? "az-unlocking" : "")}>
            <UserAvatar name={partnerName} avatarId={partnerAvatarId} size={112} />
          </span>
        )}
        <h2 className="font-display text-headline-lg drop-shadow">{partnerName}</h2>
        <p className="text-body-lg tabular-nums text-white/75 drop-shadow">{status}</p>
      </div>

      {video && local && phase !== "incoming" && (
        <video
          ref={localVideo}
          autoPlay
          playsInline
          muted
          className={"absolute right-4 top-[max(1rem,env(safe-area-inset-top))] h-44 w-28 rounded-2xl bg-black object-cover shadow-lg ring-2 ring-white/20 " + (facing === "user" ? "-scale-x-100 " : "") + (camOff ? "opacity-30" : "")}
        />
      )}

      <div className="relative flex items-center justify-center gap-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-6">
        {phase === "incoming" ? (
          <>
            <RoundButton label="Decline" tone="red" onClick={decline}><PhoneOff size={28} /></RoundButton>
            <RoundButton label="Answer" tone="green" onClick={() => void accept()}>
              {video ? <Video size={28} /> : <Phone size={28} />}
            </RoundButton>
          </>
        ) : phase === "ended" ? null : (
          <>
            <RoundButton label={muted ? "Unmute" : "Mute"} tone={muted ? "light" : "glass"} onClick={toggleMute}>
              {muted ? <MicOff size={24} /> : <Mic size={24} />}
            </RoundButton>
            {video && (
              <RoundButton label={camOff ? "Camera on" : "Camera off"} tone={camOff ? "light" : "glass"} onClick={toggleCam}>
                {camOff ? <VideoOff size={24} /> : <Video size={24} />}
              </RoundButton>
            )}
            {video && (
              <RoundButton label="Flip camera" tone="glass" onClick={() => void flip()}><SwitchCamera size={24} /></RoundButton>
            )}
            <RoundButton label="Hang up" tone="red" onClick={() => finish("Call ended", phase === "outgoing" ? "missed" : "ended")}>
              <PhoneOff size={28} />
            </RoundButton>
          </>
        )}
      </div>
    </div>
  );
}

function RoundButton({ label, tone, onClick, children }: { label: string; tone: "red" | "green" | "glass" | "light"; onClick: () => void; children: React.ReactNode }) {
  const tones = {
    red: "bg-[#e5484d] text-white size-16",
    green: "bg-[#30a46c] text-white size-16",
    glass: "bg-white/15 text-white backdrop-blur size-14",
    light: "bg-white text-dawn-900 size-14",
  };
  return (
    <span className="flex flex-col items-center gap-1.5">
      <button type="button" aria-label={label} onClick={() => { haptics.tap(); onClick(); }} className={"grid place-items-center rounded-full shadow-lg transition-transform active:scale-90 " + tones[tone]}>
        {children}
      </button>
      <span className="text-label-sm text-white/70">{label}</span>
    </span>
  );
}
