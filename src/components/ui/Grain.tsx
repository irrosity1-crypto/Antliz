/**
 * A single micro-grain overlay for the whole product.
 *
 * Wide, smooth gradients step visibly on OLED phones; a little noise breaks the
 * banding and gives the surfaces the tactile warmth of heavy paper.
 *
 * It is rendered **once, fixed, at the root** — never per card and never inside
 * anything that animates. `feTurbulence` is expensive to rasterise, and
 * repeating it is one of the few ways to make a page like this genuinely slow.
 */
export function Grain() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60] h-full w-full opacity-[0.028] mix-blend-overlay"
    >
      <filter id="ll-grain">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.8"
          numOctaves="3"
          stitchTiles="stitch"
        />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter="url(#ll-grain)" />
    </svg>
  );
}
