import Link from "next/link";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="flex flex-col items-center gap-4">
        <p className="az-emoji text-5xl">🫣</p>
        <h1 className="font-display text-headline-lg">Nothing here</h1>
        <Link href="/home" className={buttonClasses()}>Take me home</Link>
      </div>
    </main>
  );
}
