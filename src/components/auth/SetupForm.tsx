"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { ApiError, api } from "@/lib/api";

/** Creates both accounts at once. Runs exactly once, guarded by SETUP_CODE. */
export function SetupForm() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const s = (k: string) => String(f.get(k) ?? "");
    setBusy(true);
    setError(null);
    try {
      await api("/auth/setup", {
        method: "POST",
        json: {
          code: s("code"),
          me: { displayName: s("meName"), username: s("meUser"), password: s("mePass") },
          partner: { displayName: s("herName"), username: s("herUser"), password: s("herPass") },
          togetherSince: s("since") || undefined,
        },
      });
      window.location.href = "/home";
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Setup failed.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6 rounded-3xl bg-surface p-6 shadow-md">
      <div className="flex flex-col gap-1 text-center">
        <h2 className="font-display text-headline-md">Set up your space</h2>
        <p className="text-body-sm text-ink-secondary">This runs once. After it, nobody else can ever sign up.</p>
      </div>
      <Field label="Setup code" name="code" type="password" hint="The SETUP_CODE from your environment" required />
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-title-md text-accent">You</legend>
        <Field label="Your name" name="meName" defaultValue="Anthony" required />
        <Field label="Username" name="meUser" autoCapitalize="none" defaultValue="anthony" hint="What you type to sign in. Letters and numbers." required />
        <Field label="Password" name="mePass" type="password" autoComplete="new-password" minLength={4} hint="4 or more characters, numbers only is fine" required />
      </fieldset>
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-title-md text-nebula-500">Her</legend>
        <Field label="Her name" name="herName" defaultValue="Liz" required />
        <Field label="Username" name="herUser" autoCapitalize="none" defaultValue="liz" required />
        <Field label="Temporary password" name="herPass" type="password" autoComplete="new-password" minLength={4} hint="She can change it in Settings" required />
      </fieldset>
      <Field label="Together since" name="since" type="date" hint="Powers your day counter and anniversary countdown" />
      {error && <p role="alert" className="text-body-sm text-error">{error}</p>}
      <Button type="submit" size="lg" loading={busy}>Create our space 💞</Button>
    </form>
  );
}
