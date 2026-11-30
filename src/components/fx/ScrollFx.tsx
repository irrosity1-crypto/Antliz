"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

// Pages that run full screen with their own scrolling are left untouched.
const SKIP = ["/chat", "/vault"];

let firstPaint = true;

/**
 * Scroll animation for the whole app, driven by data attributes so pages stay
 * plain markup:
 *   data-reveal            fades and rises in as it enters the screen
 *   data-reveal-stagger    its children rise in one after another
 *   data-photo             a photo settles in from a slight zoom
 *   data-parallax="0.2"    drifts at a different speed while scrolling
 *
 * On the very first load, whatever is already on screen stays put (no flash);
 * moving between pages, the new page's sections rise in as a soft transition.
 */
export function ScrollFx() {
  const pathname = usePathname();

  useLayoutEffect(() => {
    if (SKIP.some((p) => pathname.startsWith(p))) return;
    const root = document.querySelector("main");
    if (!root) return;
    const initial = firstPaint;
    firstPaint = false;
    const mm = gsap.matchMedia();

    mm.add(
      { motion: "(prefers-reduced-motion: no-preference)", mobile: "(max-width: 767px)" },
      (ctx) => {
        const mobile = Boolean(ctx.conditions?.mobile);
        const vh = window.innerHeight;
        const onScreen = (el: Element) => el.getBoundingClientRect().top < vh * 0.92;
        const q = <T extends Element>(sel: string) => Array.from(root.querySelectorAll<T & HTMLElement>(sel));

        // Reveals. Already-visible items on first load are skipped; on page
        // changes they animate straight away as the section transition.
        const reveal = (els: HTMLElement[], from: gsap.TweenVars, to: gsap.TweenVars) => {
          const now = els.filter(onScreen);
          const later = els.filter((el) => !onScreen(el));
          if (!initial && now.length) gsap.fromTo(now, from, { ...to, stagger: 0.06, overwrite: true });
          if (!later.length) return;
          gsap.set(later, from);
          ScrollTrigger.batch(later, {
            start: "top 92%",
            once: true,
            onEnter: (batch) => gsap.to(batch, { ...to, stagger: 0.08, overwrite: true }),
          });
        };

        const rise = { y: mobile ? 18 : 28, opacity: 0 };
        const settle = { y: 0, opacity: 1, duration: 0.7, ease: "power3.out", clearProps: "transform" };
        reveal(q("[data-reveal]"), rise, settle);
        reveal(q("[data-reveal-stagger] > *"), { y: 16, opacity: 0 }, { ...settle, duration: 0.55 });
        reveal(
          q("[data-photo]"),
          mobile ? { opacity: 0, scale: 1.06 } : { opacity: 0, scale: 1.06, filter: "blur(4px)" },
          { opacity: 1, scale: 1, ...(mobile ? {} : { filter: "blur(0px)" }), duration: 0.9, ease: "power2.out", clearProps: "filter,transform" },
        );

        // Parallax: gentler on phones so it never feels seasick.
        for (const el of q("[data-parallax]")) {
          const speed = Number(el.dataset.parallax) || 0.2;
          const trigger = el.closest("[data-parallax-root]") ?? el;
          gsap.to(el, {
            yPercent: speed * 100 * (mobile ? 0.5 : 1),
            ease: "none",
            scrollTrigger: { trigger, start: trigger === el ? "top bottom" : "top top", end: "bottom top", scrub: mobile ? true : 0.6 },
          });
        }
      },
      root,
    );

    // Photos change the page height as they load; keep the trigger points honest.
    let timer = 0;
    const refresh = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => ScrollTrigger.refresh(), 150);
    };
    root.addEventListener("load", refresh, true);
    window.addEventListener("load", refresh);

    return () => {
      window.clearTimeout(timer);
      root.removeEventListener("load", refresh, true);
      window.removeEventListener("load", refresh);
      mm.revert();
    };
  }, [pathname]);

  return null;
}
