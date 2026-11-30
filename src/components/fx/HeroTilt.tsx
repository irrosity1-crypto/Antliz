"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

/**
 * The hero leans gently towards your finger or mouse, like a card in your hand.
 * Desktop and fine pointers only; phones keep it still to save battery.
 */
export function HeroTilt({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    gsap.set(el, { transformPerspective: 900 });
    const rx = gsap.quickTo(el, "rotationX", { duration: 0.6, ease: "power3.out" });
    const ry = gsap.quickTo(el, "rotationY", { duration: 0.6, ease: "power3.out" });
    const host = el.parentElement ?? el;
    const move = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      ry(((e.clientX - r.left) / r.width - 0.5) * 10);
      rx(-((e.clientY - r.top) / r.height - 0.5) * 8);
    };
    const leave = () => { rx(0); ry(0); };
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", leave);
    return () => {
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
      gsap.killTweensOf(el);
    };
  }, []);

  return <div ref={ref} className={className} style={{ transformStyle: "preserve-3d" }}>{children}</div>;
}

/**
 * The heart between your photos is a little 3D coin: tap it and it spins over
 * to show how many days you've been together, tap again to flip it back.
 */
export function HeartCoin({ days }: { days: number | null }) {
  const coin = useRef<HTMLButtonElement>(null);
  const [back, setBack] = useState(false);

  const flip = () => {
    const el = coin.current;
    if (!el) return;
    const next = !back;
    setBack(next);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    gsap.to(el, { rotationY: next ? 180 : 0, duration: reduce ? 0 : 0.9, ease: "back.out(1.6)", overwrite: true });
    if (!reduce) gsap.fromTo(el, { scale: 1.25 }, { scale: 1, duration: 0.6, ease: "elastic.out(1, 0.5)" });
    navigator.vibrate?.(12);
  };

  return (
    <span className="relative z-10 -mx-2 [perspective:600px]">
      <button
        ref={coin}
        type="button"
        onClick={flip}
        aria-label={back ? "Show the heart" : "Flip the heart"}
        className="relative grid size-9 place-items-center rounded-full [transform-style:preserve-3d]"
      >
        <span className="az-emoji az-beat absolute inset-0 grid place-items-center rounded-full bg-white text-base shadow-md [backface-visibility:hidden]">❤️</span>
        <span className="absolute inset-0 grid place-items-center rounded-full bg-gradient-to-br from-flame-500 to-nebula-500 text-[10px] font-bold leading-none text-white shadow-md [backface-visibility:hidden] [transform:rotateY(180deg)]">
          {days === null ? "💞" : days > 9999 ? "∞" : `${days}d`}
        </span>
      </button>
    </span>
  );
}
