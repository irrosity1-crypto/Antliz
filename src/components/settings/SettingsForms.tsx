"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BellOff, BellRing, LogOut } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { ApiError, api } from "@/lib/api";
import { disablePush, enablePush, pushEnabledHere, pushSupported } from "@/lib/push";
import { forgetOfflineCopies } from "@/lib/offline";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-surface p-5 shadow-sm">
      <h2 className="text-title-md text-ink">{title}</h2>
      {children}
    </section>
  );
}

export function ProfileForm({ displayName, togetherSince }: { displayName: string; togetherSince: string | null }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await api("/settings", { method: "PATCH", json: { displayName: f.get("displayName"), togetherSince: f.get("togetherSince") || null } });
      setMsg("Saved");
      router.refresh();
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : "Couldn't save.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="Us">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Your name" name="displayName" defaultValue={displayName} required maxLength={40} />
        <Field label="Together since" name="togetherSince" type="date" defaultValue={togetherSince ?? ""} hint="Shared by both of you" />
        {msg && <p className="text-body-sm text-ink-secondary">{msg}</p>}
        <Button type="submit" loading={busy}>Save</Button>
      </form>
    </Card>
  );
}

export function PasswordForm() {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    if (f.get("next") !== f.get("again")) return setMsg("The new passwords don't match.");
    setBusy(true);
    try {
      await api("/settings/password", { method: "POST", json: { current: f.get("current"), next: f.get("next") } });
      setMsg("Password changed");
      form.reset();
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : "Couldn't change it.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="Sign-in password">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Current password" name="current" type="password" autoComplete="current-password" required />
        <Field label="New password" name="next" type="password" autoComplete="new-password" minLength={4} required />
        <Field label="New password again" name="again" type="password" autoComplete="new-password" minLength={4} required />
        <p className="text-body-sm text-ink-muted">This is separate from the vault password, which you change inside the vault.</p>
        {msg && <p className="text-body-sm text-ink-secondary">{msg}</p>}
        <Button type="submit" variant="secondary" loading={busy}>Change password</Button>
      </form>
    </Card>
  );
}

export function NotificationsCard() {
  const [state, setState] = useState<"loading" | "on" | "off" | "unsupported">("loading");
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!pushSupported() || !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) setState("unsupported");
    else void pushEnabledHere().then((on) => setState(on ? "on" : "off"));
  }, []);
  return (
    <Card title="Notifications">
      <p className="text-body-sm text-ink-secondary">New messages, nudges, plans and letters. Vault messages only ever say &quot;New message&quot;, never what&apos;s in them.</p>
      {state === "unsupported" ? (
        <p className="text-body-sm text-ink-muted">Not available here. On iPhone, add Antliz to your Home Screen and open it from there.</p>
      ) : state === "on" ? (
        <Button variant="quiet" onClick={async () => { await disablePush(); setState("off"); }}><BellOff size={18} /> Turn off on this device</Button>
      ) : (
        <Button variant="secondary" onClick={async () => {
          const r = await enablePush();
          setState(r === "subscribed" ? "on" : "off");
          if (r === "denied") setMsg("Blocked. Allow notifications in your browser or phone settings.");
          if (r === "needs-install") setMsg("Add Antliz to your Home Screen first, then open it from there.");
        }}><BellRing size={18} /> Turn on for this device</Button>
      )}
      {msg && <p className="text-body-sm text-ink-secondary">{msg}</p>}
    </Card>
  );
}

export function SignOut() {
  return (
    <Button variant="ghost" onClick={async () => { await api("/auth/logout", { method: "POST" }).catch(() => {}); forgetOfflineCopies(); window.location.href = "/signin"; }}>
      <LogOut size={18} /> Sign out
    </Button>
  );
}
