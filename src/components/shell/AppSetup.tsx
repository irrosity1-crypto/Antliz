"use client";

import { useEffect, useState } from "react";
import { BellRing, Share, SquarePlus, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useSavedInstallPrompt } from "@/lib/install-prompt";
import { enablePush, isIOS, isStandalone, pushEnabledHere, pushSupported } from "@/lib/push";

const DISMISS_KEY = "az-setup-dismissed";

/**
 * The two things that make this feel like an app: an icon on the home screen
 * and notifications. Shown on Home until both are done (or dismissed).
 */
export function AppSetup({ compact = false }: { compact?: boolean }) {
  const { prompt, clear } = useSavedInstallPrompt();
  const [installed, setInstalled] = useState(true);
  const [ios, setIos] = useState(false);
  const [push, setPush] = useState<"on" | "off" | "unsupported">("on");
  const [dismissed, setDismissed] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    setInstalled(isStandalone());
    setIos(isIOS());
    try { setDismissed(!compact && localStorage.getItem(DISMISS_KEY) === "1"); } catch { setDismissed(false); }
    if (!pushSupported() || !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) setPush("unsupported");
    else void pushEnabledHere().then((on) => setPush(on ? "on" : "off"));
  }, [compact]);

  async function turnOnPush() {
    const r = await enablePush();
    if (r === "subscribed") { setPush("on"); setMsg("Notifications are on 🔔"); }
    else if (r === "needs-install") setMsg("On iPhone, add the app to your Home Screen first, then open it from there.");
    else if (r === "denied") setMsg("Notifications are blocked. Allow them in your browser or phone settings.");
    else setMsg("Couldn't turn notifications on here.");
  }

  const needInstall = !installed;
  const needPush = push === "off" || (push === "unsupported" && ios && !installed);
  // Once notifications are on, this card has done its job: it goes away for good.
  if (dismissed || push === "on" || (!needInstall && !needPush)) return null;

  return (
    <section className="relative flex flex-col gap-4 rounded-3xl bg-amber-50 p-5 shadow-sm">
      {!compact && (
        <button type="button" aria-label="Dismiss" onClick={() => { try { localStorage.setItem(DISMISS_KEY, "1"); } catch {} setDismissed(true); }} className="absolute right-3 top-3 grid size-8 place-items-center rounded-full text-amber-700">
          <X size={16} />
        </button>
      )}
      <h2 className="font-display text-headline-sm text-amber-900">Make it an app 📱</h2>
      {needInstall && (
        ios ? (
          <ol className="flex flex-col gap-2 text-body-md text-amber-900">
            <li className="flex items-center gap-2">1. Tap <Share size={16} className="inline" /> <b>Share</b> at the bottom of Safari</li>
            <li className="flex items-center gap-2">2. Choose <SquarePlus size={16} className="inline" /> <b>Add to Home Screen</b></li>
            <li>3. Open Antliz from your home screen from now on</li>
          </ol>
        ) : prompt ? (
          <Button onClick={async () => { await prompt.prompt(); clear(); }}>Install Antliz</Button>
        ) : (
          <p className="text-body-md text-amber-900">Open your browser menu ⋮ and tap <b>Install app</b> or <b>Add to Home screen</b>.</p>
        )
      )}
      {push === "off" && (
        <Button variant="secondary" onClick={() => void turnOnPush()}>
          <BellRing size={18} /> Turn on notifications
        </Button>
      )}
      {msg && <p className="text-body-sm text-amber-800">{msg}</p>}
    </section>
  );
}
