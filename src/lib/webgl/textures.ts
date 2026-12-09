import * as THREE from "three";
import { code128 } from "$lib/code128";

/** Deterministic mulberry32 PRNG matching TurnableFrame.svelte */
function mulberry32(seed: number) {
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
 * Returns a canvas sized to `targetW × targetH`, reusing `existing` only when its pixel
 * dimensions match. WebGL2 allocates immutable storage (`texStorage2D`), so resizing a canvas
 * in place would cause `texSubImage2D` to stamp into a sub-region of the old texture.
 */
function prepareCanvasForTexture(
  targetW: number,
  targetH: number,
  existing?: THREE.CanvasTexture
): { canvas: HTMLCanvasElement; reusable: THREE.CanvasTexture | null } {
  if (existing) {
    const existingCanvas = existing.image as HTMLCanvasElement | undefined;
    if (existingCanvas && existingCanvas.width === targetW && existingCanvas.height === targetH) {
      return { canvas: existingCanvas, reusable: existing };
    }
    existing.dispose();
  }
  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  return { canvas, reusable: null };
}

/**
 * Generates a reusable soft wall-shadow texture (single low-poly quad per frame/card).
 */
export function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    // Feather-soft layered rounded rectangles (starts near-zero opacity for a smooth penumbra)
    const steps = 28;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const inset = 6 + t * 52;
      const radius = 44 * (1 - t * 0.72);
      const alpha = 0.004 + t * t * 0.095;
      ctx.fillStyle = `rgba(32, 27, 21, ${alpha.toFixed(4)})`;
      ctx.beginPath();
      ctx.roundRect(inset, inset, size - inset * 2, size - inset * 2, radius);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Renders the business card's paper back into a crisp CanvasTexture.
 * Measures the exact DOM bounding rects of `.name`, `dt`, and `dd a` inside `backEl`
 * so the rendered text aligns pixel-for-pixel with the interactive semantic DOM links.
 */
export function renderCardBackTexture(
  backEl: HTMLElement,
  dark: boolean,
  dpr: number,
  existing?: THREE.CanvasTexture
): THREE.CanvasTexture {
  const rect = backEl.getBoundingClientRect();
  const offsetW = backEl.offsetWidth;
  const offsetH = backEl.offsetHeight;
  const w = Math.max(120, Math.round(offsetW || rect.width || 256));
  const h = Math.max(180, Math.round(offsetH || rect.height || 396));
  // Normalize child bounding rects if an ancestor (e.g. `.card-throw`) is CSS-scaled during scroll
  const scaleX = offsetW > 0 && rect.width > 0 ? rect.width / offsetW : 1;
  const scaleY = offsetH > 0 && rect.height > 0 ? rect.height / offsetH : 1;
  const scale = Math.min(Math.max(dpr, 1.5), 2.5);

  const { canvas, reusable } = prepareCanvasForTexture(
    Math.round(w * scale),
    Math.round(h * scale),
    existing
  );

  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.save();
    ctx.scale(scale, scale);

    // Paper background (fixed paper color, slightly dimmed in dark mode)
    const paper = dark ? "#e6e0d3" : "#f5f1e8";
    const ink = "#1f1c18";
    const inkMuted = "#5c564b";
    const border = "#ddd5c6";

    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, w, h);

    // Subtle paper grain & fibers
    const rand = mulberry32(42);
    ctx.fillStyle = "rgba(92, 74, 52, 0.035)";
    for (let i = 0; i < 650; i++) {
      const gx = rand() * w;
      const gy = rand() * h;
      const gw = 1 + rand() * 1.5;
      ctx.fillRect(gx, gy, gw, 1);
    }
    ctx.strokeStyle = "rgba(108, 86, 61, 0.045)";
    ctx.lineWidth = 0.6;
    for (let i = 0; i < 70; i++) {
      const fx = rand() * w;
      const fy = rand() * h;
      const len = 4 + rand() * 10;
      const ang = (rand() - 0.5) * 0.6;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
      ctx.stroke();
    }

    // Hairline border
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);

    // Draw DOM text elements at their exact measured positions relative to `backEl`
    const hasValidRect = rect.width > 10 && rect.height > 10;
    if (hasValidRect) {
      const drawElementText = (
        el: HTMLElement,
        color: string,
        underline: boolean,
        uppercase = false
      ) => {
        const cs = getComputedStyle(el);
        const er = el.getBoundingClientRect();
        const x = (er.left - rect.left) / scaleX;
        const y = (er.top - rect.top) / scaleY;
        const maxW = Math.max(20, er.width / scaleX + 2);
        const fontSize = parseFloat(cs.fontSize) || 16;
        const lineHeight = parseFloat(cs.lineHeight) || fontSize * 1.25;
        const fontWeight = cs.fontWeight || "400";
        const fontFamily = cs.fontFamily || "Reforma1969, Georgia, serif";

        ctx.fillStyle = color;
        ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
        ctx.textBaseline = "top";

        const rawText = (el.textContent ?? "").replace(/\s+/g, " ").trim();
        const text = uppercase ? rawText.toUpperCase() : rawText;

        // Simple word-wrap matching DOM box width
        const words = text.split(" ");
        const lines: string[] = [];
        let current = "";
        for (const word of words) {
          const test = current ? `${current} ${word}` : word;
          if (ctx.measureText(test).width <= maxW || !current) {
            current = test;
          } else {
            lines.push(current);
            current = word;
          }
        }
        if (current) lines.push(current);

        lines.forEach((line, idx) => {
          const ly = y + idx * lineHeight + (lineHeight - fontSize) * 0.15;
          ctx.fillText(line, x, ly);
          if (underline) {
            const tw = Math.min(maxW, ctx.measureText(line).width);
            ctx.strokeStyle = border;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x, ly + fontSize + 3);
            ctx.lineTo(x + tw, ly + fontSize + 3);
            ctx.stroke();
          }
        });
      };

      const nameEl = backEl.querySelector<HTMLElement>(".name");
      if (nameEl) drawElementText(nameEl, ink, false);

      for (const dt of backEl.querySelectorAll<HTMLElement>("dt")) {
        drawElementText(dt, inkMuted, false, true);
      }

      for (const a of backEl.querySelectorAll<HTMLElement>("dd a")) {
        drawElementText(a, ink, true, false);
      }
    }

    ctx.restore();
  }

  if (reusable) {
    reusable.needsUpdate = true;
    return reusable;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Renders the wooden back of a picture frame (raw-wood back rim, seeded plywood grain,
 * directional rail shadows, sawtooth hanger with nails, and tilted hand-placed paper sticker).
 */
export function renderWoodBackTexture(
  width: number,
  height: number,
  label: string,
  seed: number,
  dark: boolean,
  dpr: number,
  existing?: THREE.CanvasTexture
): THREE.CanvasTexture {
  const w = Math.max(160, Math.round(width));
  const h = Math.max(160, Math.round(height));
  const scale = Math.min(Math.max(dpr, 1), 2);

  const { canvas, reusable } = prepareCanvasForTexture(
    Math.round(w * scale),
    Math.round(h * scale),
    existing
  );

  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.save();
    ctx.scale(scale, scale);

    const rand = mulberry32(seed + 1);
    const stickerRotateRad = ((-5 + rand() * 9) * Math.PI) / 180;
    const stickerOffsetX = (rand() - 0.5) * 0.24 * w;
    const stickerOffsetY = (-0.06 + rand() * 0.2) * w;
    const shade = (rand() - 0.5) * 0.12;
    const grainSeedOffset = rand() * 400;

    const wood = dark ? "#a58763" : "#c9a477";
    const woodHi = dark ? "#b99c79" : "#d9ba93";
    const woodShade = dark ? "#866a4a" : "#a98257";
    const plywoodBase = dark ? [181, 159, 128] : [220, 192, 154];
    const stickerBg = dark ? "#e4ded2" : "#f7f3ea";
    const stickerInk = "#24201b";

    // Adjust plywood shade slightly per piece
    const adj = (c: number) =>
      Math.round(Math.min(255, Math.max(0, shade < 0 ? c * (1 + shade) : c + (255 - c) * shade)));
    const plywood = `rgb(${adj(plywoodBase[0])}, ${adj(plywoodBase[1])}, ${adj(plywoodBase[2])})`;

    // Frame back rim width (2.6 × front moulding width)
    const frontMoulding = Math.min(9, Math.max(4, w * 0.016));
    const rim = Math.round(frontMoulding * 2.6);

    // Recessed plywood panel
    ctx.fillStyle = plywood;
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal plywood grain streaks
    ctx.save();
    ctx.beginPath();
    ctx.rect(rim, rim, w - rim * 2, h - rim * 2);
    ctx.clip();
    for (let y = rim; y < h - rim; y += 2) {
      const wave =
        Math.sin((y + grainSeedOffset) * 0.09) * 0.5 + Math.sin((y + grainSeedOffset) * 0.27) * 0.5;
      ctx.fillStyle = wave > 0 ? "rgba(110, 76, 40, 0.045)" : "rgba(255, 244, 224, 0.03)";
      ctx.fillRect(rim, y, w - rim * 2, 1.5);
    }
    // Directional shadows cast by top and left rails onto plywood
    const topGrad = ctx.createLinearGradient(0, rim, 0, rim + 14);
    topGrad.addColorStop(0, "rgba(50, 32, 16, 0.42)");
    topGrad.addColorStop(1, "rgba(50, 32, 16, 0)");
    ctx.fillStyle = topGrad;
    ctx.fillRect(rim, rim, w - rim * 2, 14);

    const leftGrad = ctx.createLinearGradient(rim, 0, rim + 10, 0);
    leftGrad.addColorStop(0, "rgba(50, 32, 16, 0.25)");
    leftGrad.addColorStop(1, "rgba(50, 32, 16, 0)");
    ctx.fillStyle = leftGrad;
    ctx.fillRect(rim, rim, 10, h - rim * 2);
    ctx.restore();

    // Mitred raw-wood back rim (4 trapezoids, lit from above)
    // Top rail
    ctx.fillStyle = woodHi;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w - rim, rim);
    ctx.lineTo(rim, rim);
    ctx.closePath();
    ctx.fill();

    // Left rail
    ctx.fillStyle = wood;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(rim, rim);
    ctx.lineTo(rim, h - rim);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Right rail
    ctx.fillStyle = woodShade;
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w, h);
    ctx.lineTo(w - rim, h - rim);
    ctx.lineTo(w - rim, rim);
    ctx.closePath();
    ctx.fill();

    // Bottom rail
    ctx.fillStyle = woodShade;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(rim, h - rim);
    ctx.lineTo(w - rim, h - rim);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Inner seam line
    ctx.strokeStyle = "rgba(60, 40, 20, 0.42)";
    ctx.lineWidth = 1;
    ctx.strokeRect(rim + 0.5, rim + 0.5, w - rim * 2 - 1, h - rim * 2 - 1);

    // Sawtooth metal hanger near top center
    const hangerW = Math.min(52, Math.max(28, w * 0.15));
    const hangerH = Math.min(10, Math.max(6, w * 0.02));
    const hx = (w - hangerW) / 2;
    const hy = rim + (h - rim * 2) * 0.07;

    ctx.fillStyle = "rgba(40, 26, 12, 0.36)";
    ctx.fillRect(hx + 1.5, hy + 3, hangerW, hangerH);

    const metalGrad = ctx.createLinearGradient(0, hy, 0, hy + hangerH);
    metalGrad.addColorStop(0, "#b8b4ac");
    metalGrad.addColorStop(0.5, "#87837c");
    metalGrad.addColorStop(1, "#625e57");
    ctx.fillStyle = metalGrad;
    ctx.fillRect(hx, hy, hangerW, hangerH);

    // Two nails at ends of hanger
    const nailR = Math.max(2, hangerH * 0.36);
    for (const nx of [hx + nailR + 2, hx + hangerW - nailR - 2]) {
      ctx.beginPath();
      ctx.arc(nx, hy + hangerH / 2, nailR, 0, Math.PI * 2);
      ctx.fillStyle = "#d9d6cf";
      ctx.fill();
      ctx.strokeStyle = "#5c5851";
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // Hand-placed paper sticker with artwork label
    const fontSize = Math.min(22, Math.max(14, w * 0.05));
    ctx.font = `italic 400 ${fontSize}px Reforma1969, Georgia, serif`;
    const textMetrics = ctx.measureText(label);
    const padX = Math.min(20, Math.max(11, w * 0.045));
    const padY = Math.min(13, Math.max(6, w * 0.026));
    const stW = Math.min(w * 0.72, textMetrics.width + padX * 2);
    const stH = fontSize * 1.25 + padY * 2;

    ctx.save();
    ctx.translate(w / 2 + stickerOffsetX, h / 2 + stickerOffsetY);
    ctx.rotate(stickerRotateRad);

    ctx.shadowColor = "rgba(40, 28, 16, 0.32)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = stickerBg;
    ctx.fillRect(-stW / 2, -stH / 2, stW, stH);

    ctx.shadowColor = "transparent";
    ctx.fillStyle = stickerInk;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 0, 1, stW - padX);
    ctx.restore();

    ctx.restore();
  }

  if (reusable) {
    reusable.needsUpdate = true;
    return reusable;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export interface TvBackButtonOptions {
  stageEl?: HTMLElement | null;
  buttonEl?: HTMLButtonElement | null;
  hovered?: boolean;
  pressed?: boolean;
}

/**
 * Renders the black-plastic television back for film frames:
 * outer casing rim, raised rear housing, ventilation slots, 4 VESA mount holes,
 * recessed port panel, uppercase mono rating label with Code 128 barcode, and
 * full casing Play/Pause push button (recessed well, rubber cap, icon, embossed label, status LED).
 */
export function renderTvBackTexture(
  width: number,
  height: number,
  label: string,
  paused: boolean,
  dpr: number,
  existing?: THREE.CanvasTexture,
  buttonOpts?: TvBackButtonOptions
): THREE.CanvasTexture {
  const w = Math.max(240, Math.round(width));
  const h = Math.max(135, Math.round(height));
  const scale = Math.min(Math.max(dpr, 1), 2);

  const { canvas, reusable } = prepareCanvasForTexture(
    Math.round(w * scale),
    Math.round(h * scale),
    existing
  );

  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.save();
    ctx.scale(scale, scale);

    const frontMoulding = Math.min(9, Math.max(4, w * 0.016));
    const rim = Math.round(frontMoulding * 1.7);

    // Outer casing rim
    ctx.fillStyle = "#19191b";
    ctx.fillRect(0, 0, w, h);

    // Inner back panel gradient
    const panelGrad = ctx.createLinearGradient(0, rim, 0, h - rim);
    panelGrad.addColorStop(0, "#36363a");
    panelGrad.addColorStop(0.45, "#2a2a2d");
    panelGrad.addColorStop(1, "#1f1f21");
    ctx.fillStyle = panelGrad;
    ctx.fillRect(rim, rim, w - rim * 2, h - rim * 2);

    // Subtle matte plastic specks
    const rand = mulberry32(99);
    ctx.fillStyle = "rgba(255, 255, 255, 0.025)";
    for (let i = 0; i < 400; i++) {
      ctx.fillRect(rim + rand() * (w - rim * 2), rim + rand() * (h - rim * 2), 1.2, 1.2);
    }

    // Inner panel border seam
    ctx.strokeStyle = "rgba(0, 0, 0, 0.65)";
    ctx.lineWidth = 1;
    ctx.strokeRect(rim + 0.5, rim + 0.5, w - rim * 2 - 1, h - rim * 2 - 1);

    // Raised rear housing box
    const innerW = w - rim * 2;
    const innerH = h - rim * 2;
    const hx = rim + innerW * 0.15;
    const hy = rim + innerH * 0.14;
    const hw = innerW * 0.7;
    const hh = innerH * 0.74;

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 6;
    const housingGrad = ctx.createLinearGradient(0, hy, 0, hy + hh);
    housingGrad.addColorStop(0, "#38383d");
    housingGrad.addColorStop(0.6, "#2a2a2d");
    housingGrad.addColorStop(1, "#222225");
    ctx.fillStyle = housingGrad;
    ctx.fillRect(hx, hy, hw, hh);
    ctx.restore();

    // Housing bevel highlight
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hx + 0.5, hy + hh - 0.5);
    ctx.lineTo(hx + 0.5, hy + 0.5);
    ctx.lineTo(hx + hw - 0.5, hy + 0.5);
    ctx.stroke();

    // Two rows of ventilation slots along the top
    const ventX = hx + hw * 0.12;
    const ventW = hw * 0.76;
    const ventY = hy + hh * 0.09;
    const ventRowH = Math.max(3, hh * 0.045);
    const slotW = Math.min(4, Math.max(2, w * 0.0045));
    const slotStep = Math.min(10, Math.max(5, w * 0.0125));
    for (const rowOffset of [0, hh * 0.075]) {
      for (let sx = ventX; sx < ventX + ventW - slotW; sx += slotStep) {
        ctx.fillStyle = "#060607";
        ctx.fillRect(sx, ventY + rowOffset, slotW, ventRowH);
        ctx.fillStyle = "rgba(255, 255, 255, 0.09)";
        ctx.fillRect(sx, ventY + rowOffset + ventRowH, slotW, 1);
      }
    }

    // 4 VESA mount holes
    const holeR = Math.min(8, Math.max(3.5, w * 0.01));
    const vesaW = hw * 0.3;
    const vesaH = hh * 0.3;
    const vesaCx = hx + hw * 0.5;
    const vesaCy = hy + hh * 0.46;
    const vesaPoints = [
      [vesaCx - vesaW / 2, vesaCy - vesaH / 2],
      [vesaCx + vesaW / 2, vesaCy - vesaH / 2],
      [vesaCx - vesaW / 2, vesaCy + vesaH / 2],
      [vesaCx + vesaW / 2, vesaCy + vesaH / 2]
    ];
    for (const [vx, vy] of vesaPoints) {
      ctx.beginPath();
      ctx.arc(vx, vy, holeR, 0, Math.PI * 2);
      ctx.fillStyle = "#44444a";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(vx, vy, holeR * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = "#060607";
      ctx.fill();
    }

    // Recessed connection port panel (bottom-right)
    const portW = hw * 0.24;
    const portH = hh * 0.11;
    const portX = hx + hw * 0.94 - portW;
    const portY = hy + hh * 0.89 - portH;
    ctx.fillStyle = "#1c1c1e";
    ctx.fillRect(portX, portY, portW, portH);
    ctx.strokeStyle = "rgba(0,0,0,0.65)";
    ctx.strokeRect(portX + 0.5, portY + 0.5, portW - 1, portH - 1);
    ctx.fillStyle = "#060607";
    for (const frac of [0.1, 0.34, 0.58]) {
      ctx.fillRect(portX + portW * frac, portY + portH * 0.32, portW * 0.16, portH * 0.36);
    }
    ctx.beginPath();
    ctx.arc(portX + portW * 0.87, portY + portH * 0.5, portH * 0.24, 0, Math.PI * 2);
    ctx.fill();

    // Casing Play/Pause push button (recessed well, rubber cap + icon, embossed label, status LED)
    const hovered = buttonOpts?.hovered ?? false;
    const pressed = buttonOpts?.pressed ?? false;
    const stageEl = buttonOpts?.stageEl ?? null;
    const buttonEl = buttonOpts?.buttonEl ?? null;

    const stageRect = stageEl?.getBoundingClientRect();
    const btnRect = buttonEl?.getBoundingClientRect();
    const hasBtnRect =
      stageRect &&
      btnRect &&
      stageRect.width > 10 &&
      stageRect.height > 10 &&
      btnRect.width > 10 &&
      btnRect.height > 10;

    const btnFontSize = Math.min(12, Math.max(9, w * 0.014));
    const labelSpans = buttonEl?.querySelectorAll<HTMLElement>(".tv-button-label > span");
    const currentLabelText = (
      (paused ? labelSpans?.[0]?.textContent : labelSpans?.[1]?.textContent)?.trim() ||
      (paused ? "PLAY" : "PAUSE")
    ).toUpperCase();

    let capCx: number;
    let capCy: number;
    let capR: number;
    let labelX: number;
    let labelCy: number;
    let ledCx: number;
    let ledCy: number;
    let ledR: number;

    if (hasBtnRect && stageRect && btnRect) {
      const sx = w / stageRect.width;
      const sy = h / stageRect.height;
      const capEl = buttonEl?.querySelector<HTMLElement>(".tv-button-cap");
      const labelEl = buttonEl?.querySelector<HTMLElement>(".tv-button-label");
      const ledEl = buttonEl?.querySelector<HTMLElement>(".tv-led");
      const capRect = capEl?.getBoundingClientRect();
      const labelRect = labelEl?.getBoundingClientRect();
      const ledRect = ledEl?.getBoundingClientRect();

      const btnLeft = (btnRect.left - stageRect.left) * sx;
      const btnTop = (btnRect.top - stageRect.top) * sy;
      const btnH = btnRect.height * sy;
      const btnW = btnRect.width * sx;

      if (capRect && capRect.width > 2) {
        capCx = (capRect.left - stageRect.left + capRect.width / 2) * sx;
        capCy = (capRect.top - stageRect.top + capRect.height / 2) * sy;
        capR = (capRect.width * sx) / 2;
      } else {
        capR = Math.min(16, Math.max(9, w * 0.02));
        capCx = btnLeft + capR;
        capCy = btnTop + btnH / 2;
      }

      if (labelRect && labelRect.width > 2) {
        labelX = (labelRect.left - stageRect.left) * sx;
        labelCy = (labelRect.top - stageRect.top + labelRect.height / 2) * sy;
      } else {
        labelX = capCx + capR + Math.min(9.6, Math.max(5.6, w * 0.012));
        labelCy = capCy;
      }

      if (ledRect && ledRect.width > 1) {
        ledCx = (ledRect.left - stageRect.left + ledRect.width / 2) * sx;
        ledCy = (ledRect.top - stageRect.top + ledRect.height / 2) * sy;
        ledR = Math.max(2, (ledRect.width * sx) / 2);
      } else {
        ledR = Math.min(3.5, Math.max(2, w * 0.004));
        ledCx = btnLeft + btnW - ledR;
        ledCy = capCy;
      }
    } else {
      // Fallback matching TurnableFrame.svelte `.back-action { right: 7%; bottom: 26%; }`
      capR = Math.min(16, Math.max(9, w * 0.02));
      const gap = Math.min(9.6, Math.max(5.6, w * 0.012));
      ledR = Math.min(3.5, Math.max(2, w * 0.004));
      ctx.font = `700 ${btnFontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const lblMeasure = ctx.measureText(currentLabelText).width * 1.14;
      const totalW = capR * 2 + gap + lblMeasure + gap + ledR * 2;
      const rightEdge = hx + hw * 0.93;
      const centerY = hy + hh * 0.74 - capR;
      capCx = rightEdge - totalW + capR;
      capCy = centerY;
      labelX = capCx + capR + gap;
      labelCy = centerY;
      ledCx = rightEdge - ledR;
      ledCy = centerY;
    }

    // 1. Recessed well around rubber cap
    const wellPad = Math.min(4, Math.max(2, w * 0.005));
    ctx.beginPath();
    ctx.arc(capCx, capCy, capR + wellPad + 1, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(capCx, capCy, capR + wellPad, 0, Math.PI * 2);
    ctx.fillStyle = "#121214";
    ctx.fill();

    // 2. Round rubber cap (sinks 1px when pressed)
    const pressOffset = pressed ? 1 : 0;
    const capDrawY = capCy + pressOffset;

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
    ctx.shadowBlur = pressed ? 1 : 2.5;
    ctx.shadowOffsetY = pressed ? 0.5 : 2;
    const capGrad = ctx.createRadialGradient(
      capCx,
      capDrawY - capR * (pressed ? 0.3 : 0.4),
      capR * 0.1,
      capCx,
      capDrawY,
      capR
    );
    if (pressed) {
      capGrad.addColorStop(0, "#46464b");
      capGrad.addColorStop(0.65, "#28282b");
      capGrad.addColorStop(1, "#1f1f22");
    } else if (hovered) {
      capGrad.addColorStop(0, "#5c5c63");
      capGrad.addColorStop(0.65, "#323237");
      capGrad.addColorStop(1, "#252529");
    } else {
      capGrad.addColorStop(0, "#505056");
      capGrad.addColorStop(0.65, "#2c2c30");
      capGrad.addColorStop(1, "#222225");
    }
    ctx.beginPath();
    ctx.arc(capCx, capDrawY, capR, 0, Math.PI * 2);
    ctx.fillStyle = capGrad;
    ctx.fill();
    ctx.restore();

    // Cap top rim highlight
    ctx.beginPath();
    ctx.arc(capCx, capDrawY, capR - 0.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.strokeStyle = pressed ? "rgba(0, 0, 0, 0.45)" : "rgba(255, 255, 255, 0.18)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Play triangle (paused) or Pause two-bars (playing) icon inside cap
    const iconSize = capR * 2 * 0.38;
    const iconX = capCx - iconSize / 2;
    const iconY = capDrawY - iconSize / 2;
    ctx.fillStyle = hovered ? "#dadadf" : "#c4c4c9";
    if (paused) {
      ctx.beginPath();
      ctx.moveTo(iconX + iconSize * 0.18, iconY);
      ctx.lineTo(iconX + iconSize, iconY + iconSize * 0.5);
      ctx.lineTo(iconX + iconSize * 0.18, iconY + iconSize);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(iconX + iconSize * 0.08, iconY, iconSize * 0.3, iconSize);
      ctx.fillRect(iconX + iconSize * 0.62, iconY, iconSize * 0.3, iconSize);
    }

    // 3. Embossed uppercase mono label
    ctx.save();
    ctx.font = `700 ${btnFontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
    ctx.fillText(currentLabelText, labelX, labelCy - 1);
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.fillText(currentLabelText, labelX, labelCy + 1);
    ctx.fillStyle = hovered ? "#a9a9af" : "#8f8f95";
    ctx.fillText(currentLabelText, labelX, labelCy);
    ctx.restore();

    // 4. Status LED (glowing green while playing, dark recessed green while paused)
    if (!paused) {
      const glow = ctx.createRadialGradient(ledCx, ledCy, ledR * 0.2, ledCx, ledCy, ledR * 2.6);
      glow.addColorStop(0, "rgba(95, 224, 122, 0.7)");
      glow.addColorStop(1, "rgba(95, 224, 122, 0)");
      ctx.beginPath();
      ctx.arc(ledCx, ledCy, ledR * 2.6, 0, Math.PI * 2);
      ctx.fillStyle = glow;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(ledCx, ledCy, ledR, 0, Math.PI * 2);
    ctx.fillStyle = paused ? "#2b3a2d" : "#5fe07a";
    ctx.fill();

    // Rating label with real Code 128 barcode (bottom-left of housing)
    const barcode = code128(label);
    const lblX = hx + hw * 0.07;
    const lblFontSize = Math.min(14, Math.max(9, w * 0.018));
    const lblPadX = Math.min(12, Math.max(7, w * 0.019));
    const lblPadY = Math.min(9, Math.max(5, w * 0.013));
    const modW = Math.min(1.5, Math.max(0.75, w * 0.002));
    const bcW = Math.min(hw * 0.42, barcode.width * modW);
    const bcH = lblFontSize * 1.6;
    ctx.font = `700 ${lblFontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    const lblText = label.toUpperCase();
    const lblW = Math.min(hw * 0.48, Math.max(ctx.measureText(lblText).width, bcW) + lblPadX * 2);
    const lblH = lblFontSize * 1.2 + bcH + lblPadY * 2 + 5;
    const lblY = hy + hh * 0.95 - lblH;

    ctx.fillStyle = "#e4e3de";
    ctx.fillRect(lblX, lblY, lblW, lblH);
    ctx.fillStyle = "#1d1d1f";
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillText(lblText, lblX + lblPadX, lblY + lblPadY, lblW - lblPadX * 2);

    // Draw Code 128 SVG path bars
    ctx.save();
    ctx.translate(lblX + lblPadX, lblY + lblPadY + lblFontSize * 1.2 + 4);
    ctx.scale((lblW - lblPadX * 2) / barcode.width, bcH);
    const p2d = new Path2D(barcode.path);
    ctx.fillStyle = "#1d1d1f";
    ctx.fill(p2d);
    ctx.restore();

    ctx.restore();
  }

  if (reusable) {
    reusable.needsUpdate = true;
    return reusable;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
