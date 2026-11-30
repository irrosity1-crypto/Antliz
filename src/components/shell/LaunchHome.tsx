"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * Opening the app always starts on the home screen ("Us").
 *
 * Phones like to reopen a home-screen app on whatever page it was last on.
 * A fresh launch (not just coming back from the background) is detected with
 * a per-session flag, and goes home, unless it was opened on purpose at a
 * specific place: a notification, an app shortcut, or the home screen itself.
 */
export function LaunchHome() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  useEffect(() => {
    let launched = false;
    try {
      launched = sessionStorage.getItem("az-launched") === "1";
      sessionStorage.setItem("az-launched", "1");
    } catch {
      return; // No session storage (private mode): leave navigation alone.
    }
    if (launched) return;
    const src = params.get("src");
    if (src === "notification" || src === "shortcut") return;
    if (pathname !== "/home") router.replace("/home");
    // Only ever on the very first render of a session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
