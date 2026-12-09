import * as THREE from "three";
import type { Picture } from "vite-imagetools";
import { code128 } from "$lib/code128";
import type { CardConfig } from "./types";

/**
 * Deterministic PRNG matching TurnableFrame.svelte's mulberry32 so every wood back's
 * sticker tilt/offset and plywood grain cut matches `master` identically.
 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Extract the best high-resolution WebP (or fallback JPEG) URL from an `@sveltejs/enhanced-img` Picture.
 */
export function extractPictureUrl(picture: Picture): string {
  const webpSource = picture.sources.webp;
  if (webpSource) {
    const candidates = webpSource
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean);
    const largest = candidates[candidates.length - 1];
    if (largest) {
      const url = largest.split(/\s+/)[0];
      if (url) return url;
    }
  }
  return picture.img.src;
}

/**
 * Helper to load an HTMLImageElement for drawing onto CanvasTextures.
 */
export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

/**
 * Wrap text into balanced lines fitting within maxWidth.
 */
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Renders the exact paper back of BusinessCard.svelte onto a high-DPI CanvasTexture:
 * - #f5f1e8 (light) or #e6e0d3 (dark) paper base + tiled paper.webp
 * - 1px #ddd5c6 border
 * - Reforma1969 artist name at top
 * - Bottom-aligned EMAIL, INSTAGRAM, PAYPAL entries with monospace uppercase labels & underlined links
 */
export function drawCardBackCanvas(
  canvas: HTMLCanvasElement,
  config: CardConfig,
  paperImg: HTMLImageElement | null,
  isDark: boolean
): void {
  const w = 768;
  const h = Math.round((w * 85) / 55); // 1187px
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Paper base color (matches BusinessCard.svelte --paper)
  const paperColor = isDark ? "#e6e0d3" : "#f5f1e8";
  const inkColor = "#1f1c18";
  const mutedColor = "#5c564b";
  const lineColor = "#ddd5c6";

  ctx.fillStyle = paperColor;
  ctx.fillRect(0, 0, w, h);

  // Tile paper.webp at 220px CSS scale (card width ~256px -> tile ~ 220/256 * w)
  if (paperImg && paperImg.complete && paperImg.naturalWidth > 0) {
    const tileSize = Math.round((220 / 256) * w);
    ctx.save();
    for (let y = 0; y < h; y += tileSize) {
      for (let x = 0; x < w; x += tileSize) {
        ctx.drawImage(paperImg, x, y, tileSize, tileSize);
      }
    }
    ctx.restore();
  }

  // 1px border (scaled to canvas resolution)
  const borderPx = Math.max(2, Math.round(w / 256));
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = borderPx;
  ctx.strokeRect(borderPx / 2, borderPx / 2, w - borderPx, h - borderPx);

  // Padding: clamp(1.25rem, 9cqi, 2.25rem) -> ~9% of width
  const pad = Math.round(w * 0.09);
  const contentW = w - pad * 2;

  // Artist name (Reforma1969, ~9.5cqi = 0.095 * w)
  const nameSize = Math.round(w * 0.095);
  ctx.fillStyle = inkColor;
  ctx.font = `400 ${nameSize}px "Reforma1969", Georgia, "Times New Roman", serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const nameLines = wrapText(ctx, config.name, contentW);
  const nameLineHeight = Math.round(nameSize * 1.12);
  nameLines.forEach((line, i) => {
    ctx.fillText(line, pad, pad + i * nameLineHeight);
  });

  // Contact list aligned to bottom
  const dtSize = Math.round((11 / 256) * w); // 0.6875rem on 16rem card
  const ddSize = Math.round((16 / 256) * w); // clamp(1rem, 4.6cqi, 1.25rem) -> 16px on 256px card
  const ddLineH = Math.round(ddSize * 1.35);
  const itemGap = Math.round(w * 0.035);
  const labelGap = Math.round(dtSize * 0.35);

  const entries = [
    { label: config.emailLabel.toUpperCase(), value: config.email },
    { label: config.instagramLabel.toUpperCase(), value: `@${config.instagramHandle}\u00a0↗` },
    { label: config.paypalLabel.toUpperCase(), value: `paypal.me/${config.paypalHandle}\u00a0↗` }
  ];

  // Measure total height of contact block
  ctx.font = `400 ${ddSize}px "Reforma1969", Georgia, "Times New Roman", serif`;
  const wrappedEntries = entries.map((entry) => ({
    label: entry.label,
    lines: wrapText(ctx, entry.value, contentW)
  }));

  let totalContactH = 0;
  wrappedEntries.forEach((entry, idx) => {
    totalContactH += dtSize + labelGap + entry.lines.length * ddLineH;
    if (idx < wrappedEntries.length - 1) totalContactH += itemGap;
  });

  let cursorY = h - pad - totalContactH;

  for (const entry of wrappedEntries) {
    // Label (monospace uppercase with letter spacing)
    ctx.fillStyle = mutedColor;
    ctx.font = `400 ${dtSize}px ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace`;
    drawSpacedText(ctx, entry.label, pad, cursorY, dtSize * 0.14);
    cursorY += dtSize + labelGap;

    // Value (Reforma1969 with subtle underline)
    ctx.fillStyle = inkColor;
    ctx.font = `400 ${ddSize}px "Reforma1969", Georgia, "Times New Roman", serif`;
    for (const line of entry.lines) {
      ctx.fillText(line, pad, cursorY);
      const textW = ctx.measureText(line).width;
      const underlineY = cursorY + ddSize + Math.round(ddSize * 0.18);
      ctx.fillStyle = lineColor;
      ctx.fillRect(pad, underlineY, textW, Math.max(2, Math.round(w / 320)));
      ctx.fillStyle = inkColor;
      cursorY += ddLineH;
    }

    cursorY += itemGap;
  }
}

function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  letterSpacing: number
): void {
  let cx = x;
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + letterSpacing;
  }
}

export function createCardBackTexture(
  config: CardConfig,
  paperImg: HTMLImageElement | null,
  isDark: boolean
): { texture: THREE.CanvasTexture; canvas: HTMLCanvasElement } {
  const canvas = document.createElement("canvas");
  drawCardBackCanvas(canvas, config, paperImg, isDark);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, canvas };
}

/**
 * Renders the recessed birch-plywood back of a wooden picture frame (inside the raw-wood rim),
 * matching TurnableFrame.svelte:
 * - plywood.webp tile with seeded offset & ±6% tint over #dcc09a (light) / #b59f80 (dark)
 * - directional inset shadows cast by the raised raw-wood back rim
 * - sawtooth hanger drop shadow at top 7%
 * - hand-placed tilted paper sticker with italic Reforma1969 title
 */
export function drawWoodBackCanvas(
  canvas: HTMLCanvasElement,
  title: string,
  seed: number,
  aspectRatio: number,
  plywoodImg: HTMLImageElement | null,
  isDark: boolean
): void {
  const w = 768;
  const h = Math.max(384, Math.min(1280, Math.round(w / Math.max(0.45, aspectRatio))));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Exact mulberry32 stream matching TurnableFrame.svelte
  const next = mulberry32(seed + 1);
  const stickerRotateDeg = -5 + next() * 9;
  const stickerXFrac = (next() - 0.5) * 0.24;
  const stickerYFrac = -0.06 + next() * 0.2;
  const shadePct = (next() - 0.5) * 12; // -6%..+6%
  const grainOffsetX = Math.floor(next() * 1200);
  const grainOffsetY = Math.floor(next() * 400);

  // Base plywood color
  ctx.fillStyle = isDark ? "#b59f80" : "#dcc09a";
  ctx.fillRect(0, 0, w, h);

  // Subtle sheet tint (±6% white or black)
  if (Math.abs(shadePct) > 0.1) {
    ctx.fillStyle =
      shadePct < 0
        ? `rgba(0, 0, 0, ${Math.abs(shadePct) / 100})`
        : `rgba(255, 255, 255, ${shadePct / 100})`;
    ctx.fillRect(0, 0, w, h);
  }

  // Tile plywood.webp with seeded offset (1200x400 CSS scale -> scaled to canvas)
  if (plywoodImg && plywoodImg.complete && plywoodImg.naturalWidth > 0) {
    const scale = w / 420;
    const tileW = Math.round(1200 * scale);
    const tileH = Math.round(400 * scale);
    const ox = -Math.round((grainOffsetX % 1200) * scale);
    const oy = -Math.round((grainOffsetY % 400) * scale);
    ctx.save();
    for (let y = oy; y < h; y += tileH) {
      for (let x = ox; x < w; x += tileW) {
        ctx.drawImage(plywoodImg, x, y, tileW, tileH);
      }
    }
    ctx.restore();
  }

  // Directional inset shadows cast by top & left raw-wood rim
  const topGrad = ctx.createLinearGradient(0, 0, 0, Math.round(w * 0.032));
  topGrad.addColorStop(0, "rgba(50, 32, 16, 0.48)");
  topGrad.addColorStop(1, "rgba(50, 32, 16, 0)");
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, w, Math.round(w * 0.032));

  const leftGrad = ctx.createLinearGradient(0, 0, Math.round(w * 0.022), 0);
  leftGrad.addColorStop(0, "rgba(50, 32, 16, 0.28)");
  leftGrad.addColorStop(1, "rgba(50, 32, 16, 0)");
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, Math.round(w * 0.022), h);

  // Subtle dark inner seam where rim meets plywood
  ctx.strokeStyle = "rgba(60, 40, 20, 0.42)";
  ctx.lineWidth = Math.max(2, Math.round(w * 0.004));
  ctx.strokeRect(1, 1, w - 2, h - 2);

  // Sawtooth hanger shadow at top: 7%, left: 50%
  const hangerW = Math.round(w * 0.15);
  const hangerH = Math.round(w * 0.02);
  const hangerX = Math.round((w - hangerW) / 2);
  const hangerY = Math.round(h * 0.07);
  ctx.save();
  ctx.shadowColor = "rgba(40, 26, 12, 0.5)";
  ctx.shadowBlur = Math.round(w * 0.016);
  ctx.shadowOffsetX = Math.round(w * 0.004);
  ctx.shadowOffsetY = Math.round(w * 0.01);
  ctx.fillStyle = "rgba(40, 26, 12, 0.35)";
  ctx.fillRect(hangerX, hangerY, hangerW, hangerH);
  ctx.restore();

  // Hand-placed paper sticker
  const fontSize = Math.round(w * 0.05);
  ctx.font = `italic 400 ${fontSize}px "Reforma1969", Georgia, "Times New Roman", serif`;
  const textMetrics = ctx.measureText(title);
  const padX = Math.round(w * 0.045);
  const padY = Math.round(w * 0.026);
  const stickerW = Math.min(w * 0.76, textMetrics.width + padX * 2);
  const stickerH = fontSize * 1.25 + padY * 2;
  const centerX = w * 0.5 + stickerXFrac * w;
  const centerY = h * 0.5 + stickerYFrac * w;

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate((stickerRotateDeg * Math.PI) / 180);

  ctx.shadowColor = "rgba(40, 28, 16, 0.32)";
  ctx.shadowBlur = Math.round(w * 0.012);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.round(w * 0.005);
  ctx.fillStyle = isDark ? "#e4ded2" : "#f7f3ea";
  ctx.fillRect(-stickerW / 2, -stickerH / 2, stickerW, stickerH);

  ctx.shadowColor = "transparent";
  ctx.fillStyle = "#24201b";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, 0, Math.round(fontSize * 0.04));
  ctx.restore();
}

export function createWoodBackTexture(
  title: string,
  seed: number,
  aspectRatio: number,
  plywoodImg: HTMLImageElement | null,
  isDark: boolean
): { texture: THREE.CanvasTexture; canvas: HTMLCanvasElement } {
  const canvas = document.createElement("canvas");
  drawWoodBackCanvas(canvas, title, seed, aspectRatio, plywoodImg, isDark);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, canvas };
}

/**
 * Metallic sawtooth hanger top surface texture (serrated metal strip + 2 nails).
 */
export function createHangerTopTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 48;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Alternating sawtooth metal pattern
    for (let x = 0; x < 256; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? "#77736c" : "#a29e96";
      ctx.fillRect(x, 0, 8, 48);
    }
    const sheen = ctx.createLinearGradient(0, 0, 0, 48);
    sheen.addColorStop(0, "rgba(255,255,255,0.38)");
    sheen.addColorStop(0.45, "rgba(255,255,255,0)");
    sheen.addColorStop(1, "rgba(0,0,0,0.28)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 256, 48);

    // Two nail heads
    for (const cx of [18, 238]) {
      const grad = ctx.createRadialGradient(cx - 2, 22, 2, cx, 24, 14);
      grad.addColorStop(0, "#d9d6cf");
      grad.addColorStop(0.6, "#6d6961");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, 24, 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Matte-black television back panel (behind the raised 3D housing).
 */
export function drawTvBackPanelCanvas(
  canvas: HTMLCanvasElement,
  tvImg: HTMLImageElement | null
): void {
  const w = 1024;
  const h = 576;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#36363a");
  bg.addColorStop(0.45, "#2a2a2d");
  bg.addColorStop(1, "#1f1f21");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (tvImg && tvImg.complete && tvImg.naturalWidth > 0) {
    const tile = 160;
    for (let y = 0; y < h; y += tile) {
      for (let x = 0; x < w; x += tile) {
        ctx.drawImage(tvImg, x, y, tile, tile);
      }
    }
  }

  // Top & left rim inset shadows
  const topGrad = ctx.createLinearGradient(0, 0, 0, 20);
  topGrad.addColorStop(0, "rgba(0,0,0,0.55)");
  topGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, w, 20);

  const leftGrad = ctx.createLinearGradient(0, 0, 14, 0);
  leftGrad.addColorStop(0, "rgba(0,0,0,0.38)");
  leftGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, 14, h);

  // Housing drop shadow footprint (inset 14% 15% 12%)
  const hx = w * 0.15;
  const hy = h * 0.14;
  const hw = w * 0.7;
  const hh = h * 0.74;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = "#18181a";
  ctx.fillRect(hx, hy, hw, hh);
  ctx.restore();
}

export function createTvBackPanelTexture(tvImg: HTMLImageElement | null): {
  texture: THREE.CanvasTexture;
  canvas: HTMLCanvasElement;
} {
  const canvas = document.createElement("canvas");
  drawTvBackPanelCanvas(canvas, tvImg);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, canvas };
}

/**
 * Raised 3D television rear housing top surface:
 * - Matte plastic grain + bevelled edges
 * - Two rows of vent slots with lit lower lips
 * - 4 VESA threaded mount holes
 * - Recessed HDMI + power connection panel
 * - Uppercase mono rating label with real Code 128 barcode
 * - Interactive Play/Pause rubber push button + embossed label + green status LED
 */
export function drawTvHousingTopCanvas(
  canvas: HTMLCanvasElement,
  title: string,
  isPlaying: boolean,
  playLabel: string,
  pauseLabel: string,
  tvImg: HTMLImageElement | null
): void {
  const w = 1024;
  const h = 608;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#36363a");
  bg.addColorStop(0.6, "#2a2a2d");
  bg.addColorStop(1, "#242427");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (tvImg && tvImg.complete && tvImg.naturalWidth > 0) {
    const tile = 180;
    for (let y = 0; y < h; y += tile) {
      for (let x = 0; x < w; x += tile) {
        ctx.drawImage(tvImg, x, y, tile, tile);
      }
    }
  }

  // Subtle top/left highlight bevel & bottom/right shadow bevel
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.fillRect(0, 0, w, 2);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fillRect(0, 0, 2, h);
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.fillRect(0, h - 2, w, 2);
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.fillRect(w - 2, 0, 2, h);

  // Two rows of ventilation slots (inset: 9% 12% auto; height: 13%)
  const ventLeft = w * 0.12;
  const ventRight = w * 0.88;
  const ventTop = h * 0.09;
  const ventH = h * 0.13;
  const slotH = ventH * 0.36;
  const row2Y = ventTop + ventH - slotH;

  for (let sx = ventLeft; sx < ventRight - 6; sx += 14) {
    // Row 1 lit lower lip + dark slot
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    ctx.fillRect(sx, ventTop + 2, 5, slotH);
    ctx.fillStyle = "#060607";
    ctx.fillRect(sx, ventTop, 5, slotH);

    // Row 2 lit lower lip + dark slot
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    ctx.fillRect(sx, row2Y + 2, 5, slotH);
    ctx.fillStyle = "#060607";
    ctx.fillRect(sx, row2Y, 5, slotH);
  }

  // Four VESA mount threaded holes (center 50%, 46%, 30% x 30%)
  const vesaCx = w * 0.5;
  const vesaCy = h * 0.46;
  const vesaHalfW = w * 0.15;
  const vesaHalfH = h * 0.15;
  const holeR = 13;
  const vesaPts: [number, number][] = [
    [vesaCx - vesaHalfW, vesaCy - vesaHalfH],
    [vesaCx + vesaHalfW, vesaCy - vesaHalfH],
    [vesaCx - vesaHalfW, vesaCy + vesaHalfH],
    [vesaCx + vesaHalfW, vesaCy + vesaHalfH]
  ];
  for (const [vx, vy] of vesaPts) {
    ctx.fillStyle = "#44444a";
    ctx.beginPath();
    ctx.arc(vx, vy, holeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#060607";
    ctx.beginPath();
    ctx.arc(vx, vy, holeR * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }

  // Recessed port panel (right: 6%, bottom: 11%, width: 24%, height: 11%)
  const portW = w * 0.24;
  const portH = h * 0.11;
  const portX = w - w * 0.06 - portW;
  const portY = h - h * 0.11 - portH;
  ctx.fillStyle = "#1c1c1e";
  ctx.fillRect(portX, portY, portW, portH);
  ctx.strokeStyle = "rgba(0,0,0,0.7)";
  ctx.lineWidth = 2;
  ctx.strokeRect(portX, portY, portW, portH);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fillRect(portX, portY + portH, portW, 2);

  // 3 HDMI slots + 1 round power socket
  ctx.fillStyle = "#060607";
  for (const frac of [0.1, 0.34, 0.58]) {
    ctx.fillRect(portX + portW * frac, portY + portH * 0.32, portW * 0.17, portH * 0.36);
  }
  ctx.beginPath();
  ctx.arc(portX + portW * 0.88, portY + portH * 0.5, portH * 0.28, 0, Math.PI * 2);
  ctx.fill();

  // Rating label with real Code 128 barcode (left: 7%, bottom: 5%)
  const barcode = code128(title);
  const labelText = title.toUpperCase();
  const labelFontSize = 22;
  ctx.font = `700 ${labelFontSize}px ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace`;
  const textW = ctx.measureText(labelText).width + labelText.length * 1.8;
  const barModulePx = Math.min(2.4, (w * 0.42) / barcode.width);
  const barcodeW = barcode.width * barModulePx;
  const barcodeH = 38;
  const lPadX = 18;
  const lPadY = 14;
  const labelW = Math.min(w * 0.48, Math.max(textW, barcodeW) + lPadX * 2);
  const labelH = lPadY * 2 + labelFontSize + 10 + barcodeH;
  const labelX = w * 0.07;
  const labelY = h - h * 0.05 - labelH;

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = "#e4e3de";
  ctx.fillRect(labelX, labelY, labelW, labelH);
  ctx.restore();

  ctx.fillStyle = "#1d1d1f";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  drawSpacedText(ctx, labelText, labelX + lPadX, labelY + lPadY, 1.8);

  // Render exact Code 128 bars from barcode.path (`M<x> 0h<w>v1h-<w>z`)
  const barStartX = labelX + lPadX;
  const barStartY = labelY + lPadY + labelFontSize + 10;
  const barRegex = /M(\d+)\s+0h(\d+)/g;
  let match: RegExpExecArray | null;
  ctx.fillStyle = "#1d1d1f";
  while ((match = barRegex.exec(barcode.path)) !== null) {
    const bx = Number(match[1]);
    const bw = Number(match[2]);
    ctx.fillRect(barStartX + bx * barModulePx, barStartY, Math.max(1, bw * barModulePx), barcodeH);
  }

  // Play/Pause push button (right: 7%, bottom: 26%)
  const btnRight = w * 0.93;
  const btnCenterY = h * (1 - 0.26) - 24;
  const actionText = (isPlaying ? pauseLabel : playLabel).toUpperCase();
  const btnFontSize = 18;
  ctx.font = `700 ${btnFontSize}px ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace`;
  const btnTextW = ctx.measureText(actionText).width + actionText.length * 2.5;
  const ledR = 6;
  const capR = 22;
  const gap = 14;

  const ledCx = btnRight - ledR;
  const textX = ledCx - ledR - gap - btnTextW;
  const capCx = textX - gap - capR;

  // Recessed well behind rubber cap
  ctx.fillStyle = "#121214";
  ctx.beginPath();
  ctx.arc(capCx, btnCenterY, capR + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Rubber cap
  const capGrad = ctx.createRadialGradient(capCx, btnCenterY - 8, 2, capCx, btnCenterY, capR);
  capGrad.addColorStop(0, "#505056");
  capGrad.addColorStop(0.65, "#2c2c30");
  capGrad.addColorStop(1, "#222225");
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.arc(capCx, btnCenterY, capR, 0, Math.PI * 2);
  ctx.fill();

  // Play triangle or Pause bars icon
  ctx.fillStyle = "#c4c4c9";
  if (isPlaying) {
    ctx.fillRect(capCx - 7, btnCenterY - 8, 5, 16);
    ctx.fillRect(capCx + 2, btnCenterY - 8, 5, 16);
  } else {
    ctx.beginPath();
    ctx.moveTo(capCx - 5, btnCenterY - 8);
    ctx.lineTo(capCx + 9, btnCenterY);
    ctx.lineTo(capCx - 5, btnCenterY + 8);
    ctx.closePath();
    ctx.fill();
  }

  // Embossed label
  ctx.fillStyle = "#8f8f95";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  drawSpacedText(ctx, actionText, textX, btnCenterY, 2.5);

  // Status LED (green glow while playing, dark while paused)
  ctx.save();
  if (isPlaying) {
    ctx.shadowColor = "rgba(74, 222, 128, 0.85)";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#4ade80";
  } else {
    ctx.fillStyle = "#1a1a1d";
  }
  ctx.beginPath();
  ctx.arc(ledCx, btnCenterY, ledR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createTvHousingTopTexture(
  title: string,
  isPlaying: boolean,
  playLabel: string,
  pauseLabel: string,
  tvImg: HTMLImageElement | null
): { texture: THREE.CanvasTexture; canvas: HTMLCanvasElement } {
  const canvas = document.createElement("canvas");
  drawTvHousingTopCanvas(canvas, title, isPlaying, playLabel, pauseLabel, tvImg);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, canvas };
}
