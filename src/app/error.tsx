"use client";

import { Button } from "@/components/ui/Button";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="flex flex-col items-center gap-4">
        <p className="az-emoji text-5xl">😵‍💫</p>
        <h1 className="font-display text-headline-lg">Something went wrong</h1>
        <p className="text-body-md text-ink-secondary">Nothing was lost. Try again.</p>
        <Button onClick={reset}>Try again</Button>
      </div>
    </main>
  );
}
