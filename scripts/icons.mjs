// Renders every PNG icon the PWA needs from one SVG design. Run: pnpm icons
import sharp from "sharp";
import { writeFileSync } from "node:fs";

const heart = "M0 -10 C -6 -22 -26 -20 -26 -4 C -26 8 -12 18 0 28 C 12 18 26 8 26 -4 C 26 -20 6 -22 0 -10 Z";

// Two hearts, overlapping: the two of you. Scale 1 = full 512 canvas.
function art(scale = 1) {
  const s = 4.6 * scale;
  return `
    <g transform="translate(232 262) scale(${s})"><path d="${heart}" fill="#ffffff" fill-opacity="0.55"/></g>
    <g transform="translate(286 238) scale(${s})"><path d="${heart}" fill="#ffffff"/></g>`;
}

function icon({ rounded = true, scale = 1 } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="g" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0" stop-color="#ae311c"/><stop offset="1" stop-color="#ff6b50"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="url(#g)"/>
  ${art(scale)}
</svg>`;
}

const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72">
  <g transform="translate(36 34) scale(1.05)"><path d="${heart}" fill="#ffffff"/></g>
</svg>`;

writeFileSync("public/icons/icon.svg", icon());
const out = [
  ["favicon-32.png", icon(), 32],
  ["icon-96.png", icon(), 96],
  ["apple-touch-icon.png", icon({ rounded: false }), 180],
  ["icon-192.png", icon(), 192],
  ["icon-512.png", icon(), 512],
  ["icon-maskable-192.png", icon({ rounded: false, scale: 0.78 }), 192],
  ["icon-maskable-512.png", icon({ rounded: false, scale: 0.78 }), 512],
  ["badge-72.png", badge, 72],
];
for (const [name, svg, size] of out) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(`public/icons/${name}`);
}
console.log("icons written:", out.map((o) => o[0]).join(", "));
