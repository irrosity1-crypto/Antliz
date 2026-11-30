"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { VaultRoom } from "@/components/vault/VaultRoom";
import { ApiError, api } from "@/lib/api";
import { createVault, proveVault, unwrapVault } from "@/lib/vault-crypto";
import { autoLockSuspended } from "@/lib/lock-suspend";
import { haptics } from "@/motion/haptics";

type Config = { configured: boolean; salt: string | null; iterations: number | null; lockedUntil: string | null };

const IDLE_LOCK_MS = 2 * 60 * 1000;

/**
 * The door. It asks for the password every single time: the key lives only in
 * this component's memory, so leaving the app, locking the phone, two idle
 * minutes or the panic button all drop it, and nothing is left to reopen with.
 */
export function VaultGate({ me, partnerName, partnerAvatarId }: { me: { id: string; displayName: string }; partnerName: string; partnerAvatarId?: string | null }) {
  const [config, setConfig] = useState<Config | null>(null);
  const [key, setKey] = useState<CryptoKey | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [understood, setUnderstood] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const idle = useRef<number | undefined>(undefined);

  useEffect(() => {
    void api<Config>("/vault/config").then(setConfig).catch(() => setError("Couldn't reach the vault."));
  }, []);

  const lock = useCallback(() => {
    setKey(null);
    setPassword("");
    window.clearTimeout(idle.current);
    void fetch("/api/v1/vault/lock", { method: "POST", keepalive: true }).catch(() => {});
  }, []);

  // Auto-lock: leave the app, switch tabs, lock the phone, or go idle.
  useEffect(() => {
    if (!key) return;
    const bump = () => {
      window.clearTimeout(idle.current);
      idle.current = window.setTimeout(lock, IDLE_LOCK_MS);
    };
    const hidden = () => document.visibilityState === "hidden" && !autoLockSuspended() && lock();
    bump();
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", lock);
    return () => {
      window.clearTimeout(idle.current);
      events.forEach((e) => window.removeEventListener(e, bump));
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", lock);
    };
  }, [key, lock]);

  async function create() {
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirm) return setError("The two passwords don't match.");
    if (!understood) return setError("Please tick the box first.");
    setWorking(true);
    setError(null);
    try {
      const { material, key } = await createVault(password);
      await api("/vault/setup", { method: "POST", json: material });
      haptics.successTick();
      setKey(key);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't create the vault.");
    } finally {
      setWorking(false);
    }
  }

  async function unlock() {
    if (!config?.salt || !config.iterations || !password) return;
    setWorking(true);
    setError(null);
    try {
      const { kek, authKey } = await proveVault(password, config.salt, config.iterations);
      const res = await api<{ wrappedKey: string; wrapIv: string }>("/vault/unlock", { method: "POST", json: { authKey } });
      setKey(await unwrapVault(kek, res.wrappedKey, res.wrapIv));
      haptics.successTick();
    } catch (e) {
      haptics.ceremonyRipple();
      setError(e instanceof ApiError ? e.message.replace(/until (\S+)\./, (_, iso: string) => `until ${new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`) : "Couldn't unlock.");
    } finally {
      setPassword("");
      setWorking(false);
    }
  }

  if (key) return <VaultRoom cryptoKey={key} me={me} partnerName={partnerName} partnerAvatarId={partnerAvatarId} onLock={lock} />;

  const field = "w-full rounded-2xl bg-nebula-800 px-4 py-3.5 text-body-lg text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-flame-400";

  return (
    <div className="ll-night fixed inset-0 z-[55] flex flex-col bg-[var(--ll-bg)] text-white">
      <div className="flex items-center p-2 pt-safe">
        <Link href="/home" aria-label="Back" className="mt-2 grid size-11 place-items-center rounded-full text-white/70"><ChevronLeft /></Link>
      </div>
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-6 px-6 pb-24">
        <span className={"grid size-20 place-items-center rounded-full bg-gradient-to-tr from-flame-600 to-flame-400 shadow-lg " + (working ? "az-unlocking" : "")}>
          <Lock size={34} />
        </span>
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="font-display text-headline-lg">Vault</h1>
          <p className="text-body-md text-white/60">
            {config?.configured ? "Enter the vault password." : "Create a password you'll both use to open it."}
          </p>
        </div>

        {config && !config.configured && (
          <form className="flex w-full flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void create(); }}>
            <input className={field} type="password" placeholder="Vault password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <input className={field} type="password" placeholder="Same password again" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            <label className="flex items-start gap-3 rounded-2xl bg-white/5 p-3 text-body-sm text-white/75">
              <input type="checkbox" className="mt-0.5 size-4 accent-[var(--flame-400)]" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />
              <span>I understand everything in the vault is encrypted with this password. <b>If we both forget it, nobody can recover what&apos;s inside</b>. Not even the app.</span>
            </label>
            <Button type="submit" size="lg" loading={working}>Create vault</Button>
          </form>
        )}

        {config?.configured && (
          <form className="flex w-full flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void unlock(); }}>
            <input className={field} type="password" placeholder="Password" autoComplete="off" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
            <Button type="submit" size="lg" loading={working} disabled={!password}>Unlock</Button>
          </form>
        )}

        {error && <p role="alert" className="text-center text-body-sm text-flame-300">{error}</p>}

        <p className="flex items-center gap-2 text-center text-label-lg text-white/40">
          <ShieldCheck size={14} /> End-to-end encrypted. Locks when you leave.
        </p>
      </div>
    </div>
  );
}
