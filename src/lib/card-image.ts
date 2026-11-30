"use client";

/**
 * Draws a game card (a truth, a dare) as a picture, so it lands in the chat as
 * a photo instead of a line of text. Rendered on the phone with a canvas, in
 * the app's own fonts and colours.
 */

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

export type CardOpts = { title: string; text: string; deck: string; from: string; tone: "flame" | "nebula" };

export async function renderCard(opts: CardOpts): Promise<Blob> {
  await document.fonts?.ready;
  const css = getComputedStyle(document.documentElement);
  const display = `${css.getPropertyValue("--font-fraunces").trim() || "Georgia"}, Georgia, serif`;
  const body = `${css.getPropertyValue("--font-jakarta").trim() || "system-ui"}, system-ui, sans-serif`;

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Background: flame, or nebula-to-flame.
  const g = ctx.createLinearGradient(0, H, W, 0);
  if (opts.tone === "flame") {
    g.addColorStop(0, "#ae311c");
    g.addColorStop(1, "#ff6b50");
  } else {
    g.addColorStop(0, "#4e4a5e");
    g.addColorStop(1, "#ff6b50");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Soft hearts in the background.
  ctx.globalAlpha = 0.1;
  ctx.font = `160px ${body}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const [x, y] of [[150, 220], [930, 330], [180, 1150], [900, 1120], [540, 1260]] as const) ctx.fillText("💗", x, y);
  ctx.globalAlpha = 1;

  // The card.
  const pad = 90;
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.beginPath();
  ctx.roundRect(pad, 200, W - pad * 2, H - 420, 64);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = `700 46px ${body}`;
  ctx.fillText(`${opts.deck}`, W / 2, 140);

  ctx.font = `600 150px ${display}`;
  ctx.font = `600 ${opts.title.length > 6 ? 116 : 150}px ${display}`;
  ctx.fillText(opts.title, W / 2, 360);

  // The question or dare itself, sized to fit.
  let size = 72;
  let lines: string[] = [];
  for (; size >= 40; size -= 4) {
    ctx.font = `500 ${size}px ${display}`;
    lines = wrap(ctx, opts.text, W - pad * 2 - 120);
    if (lines.length * size * 1.3 <= 620) break;
  }
  const lh = size * 1.3;
  const top = 700 - ((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => ctx.fillText(l, W / 2, top + i * lh));

  ctx.font = `600 40px ${body}`;
  ctx.globalAlpha = 0.9;
  ctx.fillText(`from ${opts.from} · Antliz 💗`, W / 2, H - 120);
  ctx.globalAlpha = 1;

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't draw the card"))), "image/jpeg", 0.9));
}
