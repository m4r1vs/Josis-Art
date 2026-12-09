import * as THREE from "three";
import type { Picture } from "vite-imagetools";
import { code128 } from "$lib/code128";

/**
 * Extracts the highest-resolution WebP URL from a vite-imagetools `Picture` object,
 * falling back to `picture.img.src`.
 */
export function extractPictureUrl(picture: Picture): string {
  const webpSet = picture.sources?.webp;
  if (webpSet) {
    const candidates = webpSet
      .split(",")
      .map((entry) => entry.trim().split(/\s+/))
      .filter((parts) => parts.length >= 1 && parts[0].length > 0)
      .map(([url, descriptor]) => ({
        url,
        width: descriptor ? parseInt(descriptor, 10) || 0 : 0
      }))
      .sort((a, b) => b.width - a.width);
    if (candidates.length > 0) {
      return candidates[0].url;
    }
  }
  return picture.img.src;
}

/** Mulberry32 deterministic PRNG so back sticker tilt/offset is consistent across loads */
function mulberry32(seed: number): () => number {
  let a = (seed + 0x6d2b79f5) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a CanvasTexture depicting the birch-plywood rear of a framed picture:
 * raw wood rim, subtle wood grain, sawtooth hanger at top center, and a hand-placed
 * archival paper title sticker.
 */
export function createWoodBackTexture(
  title: string,
  seed: number,
  isDark: boolean
): THREE.CanvasTexture {
  const width = 512;
  const height = 640;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const rand = mulberry32(seed + 17);
    const rim = 34;

    // Outer raw-wood rim
    ctx.fillStyle = isDark ? "#7c654b" : "#b89b78";
    ctx.fillRect(0, 0, width, height);

    // Top/left rim highlight, bottom/right rim shade
    ctx.fillStyle = isDark ? "rgba(255,245,230,0.08)" : "rgba(255,250,240,0.28)";
    ctx.fillRect(0, 0, width, rim);
    ctx.fillRect(0, 0, rim, height);
    ctx.fillStyle = isDark ? "rgba(0,0,0,0.35)" : "rgba(40,28,16,0.18)";
    ctx.fillRect(0, height - rim, width, rim);
    ctx.fillRect(width - rim, 0, rim, height);

    // Recessed plywood sheet
    const tint = (rand() - 0.5) * 14;
    const baseR = Math.round((isDark ? 128 : 196) + tint);
    const baseG = Math.round((isDark ? 105 : 168) + tint * 0.85);
    const baseB = Math.round((isDark ? 78 : 132) + tint * 0.7);
    ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
    ctx.fillRect(rim, rim, width - rim * 2, height - rim * 2);

    // Subtle horizontal plywood grain lines
    ctx.save();
    ctx.beginPath();
    ctx.rect(rim, rim, width - rim * 2, height - rim * 2);
    ctx.clip();
    for (let i = 0; i < 95; i++) {
      const y = rim + rand() * (height - rim * 2);
      const alpha = 0.03 + rand() * 0.055;
      ctx.strokeStyle =
        rand() > 0.5 ? `rgba(60, 38, 18, ${alpha})` : `rgba(255, 245, 225, ${alpha * 0.7})`;
      ctx.lineWidth = 1 + rand() * 2.4;
      ctx.beginPath();
      ctx.moveTo(rim, y);
      ctx.bezierCurveTo(
        width * 0.33,
        y + (rand() - 0.5) * 14,
        width * 0.66,
        y + (rand() - 0.5) * 14,
        width - rim,
        y + (rand() - 0.5) * 6
      );
      ctx.stroke();
    }
    ctx.restore();

    // Inner recessed shadow cast by the top and left wood rails
    const topGrad = ctx.createLinearGradient(0, rim, 0, rim + 26);
    topGrad.addColorStop(0, "rgba(20, 12, 6, 0.34)");
    topGrad.addColorStop(1, "rgba(20, 12, 6, 0)");
    ctx.fillStyle = topGrad;
    ctx.fillRect(rim, rim, width - rim * 2, 26);

    const leftGrad = ctx.createLinearGradient(rim, 0, rim + 20, 0);
    leftGrad.addColorStop(0, "rgba(20, 12, 6, 0.24)");
    leftGrad.addColorStop(1, "rgba(20, 12, 6, 0)");
    ctx.fillStyle = leftGrad;
    ctx.fillRect(rim, rim, 20, height - rim * 2);

    // Inner hairline seam
    ctx.strokeStyle = "rgba(24, 16, 10, 0.4)";
    ctx.lineWidth = 2;
    ctx.strokeRect(rim + 1, rim + 1, width - rim * 2 - 2, height - rim * 2 - 2);

    // Sawtooth brass/steel picture hanger at top center
    const hangerW = 112;
    const hangerH = 18;
    const hangerX = (width - hangerW) / 2;
    const hangerY = rim + 26;
    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    ctx.fillRect(hangerX + 2, hangerY + 4, hangerW, hangerH);
    ctx.fillStyle = isDark ? "#5d5a54" : "#7e7a72";
    ctx.fillRect(hangerX, hangerY, hangerW, hangerH);
    // Nail heads
    ctx.fillStyle = isDark ? "#33312e" : "#44413c";
    ctx.beginPath();
    ctx.arc(hangerX + 12, hangerY + hangerH / 2, 4, 0, Math.PI * 2);
    ctx.arc(hangerX + hangerW - 12, hangerY + hangerH / 2, 4, 0, Math.PI * 2);
    ctx.fill();

    // Hand-placed archival paper sticker with artwork title
    const offsetX = (rand() - 0.5) * 60;
    const offsetY = (rand() - 0.35) * 70;
    const angle = ((rand() - 0.5) * 7 * Math.PI) / 180;

    ctx.save();
    ctx.translate(width / 2 + offsetX, height * 0.52 + offsetY);
    ctx.rotate(angle);

    const stickerW = 248;
    const stickerH = 92;
    // Soft sticker shadow
    ctx.fillStyle = "rgba(25, 18, 10, 0.18)";
    ctx.fillRect(-stickerW / 2 + 2, -stickerH / 2 + 4, stickerW, stickerH);

    // Paper stock
    ctx.fillStyle = isDark ? "#e5e0d5" : "#f7f4ec";
    ctx.fillRect(-stickerW / 2, -stickerH / 2, stickerW, stickerH);
    ctx.strokeStyle = "rgba(60, 52, 42, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-stickerW / 2, -stickerH / 2, stickerW, stickerH);

    // Title text
    ctx.fillStyle = "#1f1e1c";
    ctx.font = '400 28px "Reforma1969", Georgia, serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(title, 0, 0, stickerW - 36);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a CanvasTexture depicting the matte-black rear housing of a monitor/TV
 * for film frames, including vent slots, VESA mounts, and an uppercase rating label
 * with a real Code 128 barcode.
 */
export function createTvBackTexture(title: string): THREE.CanvasTexture {
  const width = 640;
  const height = 400;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Matte-black casing background
    ctx.fillStyle = "#19191b";
    ctx.fillRect(0, 0, width, height);

    // Outer casing rim bevel
    const rim = 22;
    ctx.fillStyle = "#232327";
    ctx.fillRect(0, 0, width, rim);
    ctx.fillStyle = "#111113";
    ctx.fillRect(0, height - rim, width, rim);
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rim, rim, width - rim * 2, height - rim * 2);

    // Raised rear housing
    const houseX = 76;
    const houseY = 64;
    const houseW = width - houseX * 2;
    const houseH = height - houseY * 2;
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(houseX + 4, houseY + 6, houseW, houseH);
    ctx.fillStyle = "#1f1f22";
    ctx.fillRect(houseX, houseY, houseW, houseH);
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.strokeRect(houseX, houseY, houseW, houseH);

    // Vent slots along top of housing
    for (let row = 0; row < 2; row++) {
      const sy = houseY + 20 + row * 14;
      for (let i = 0; i < 18; i++) {
        const sx = houseX + 34 + i * 24;
        ctx.fillStyle = "#0e0e10";
        ctx.fillRect(sx, sy, 14, 5);
        ctx.fillStyle = "rgba(255,255,255,0.07)";
        ctx.fillRect(sx, sy + 5, 14, 1);
      }
    }

    // Four VESA mount screw holes
    const vesaOffsets = [
      [houseX + 38, houseY + 68],
      [houseX + houseW - 38, houseY + 68],
      [houseX + 38, houseY + houseH - 36],
      [houseX + houseW - 38, houseY + houseH - 36]
    ];
    for (const [vx, vy] of vesaOffsets) {
      ctx.fillStyle = "#0b0b0c";
      ctx.beginPath();
      ctx.arc(vx, vy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Rating label with uppercase title and Code 128 barcode
    const labelW = 248;
    const labelH = 104;
    const labelX = (width - labelW) / 2;
    const labelY = houseY + (houseH - labelH) / 2 + 12;

    ctx.fillStyle = "#ece9e2";
    ctx.fillRect(labelX, labelY, labelW, labelH);
    ctx.strokeStyle = "#2b2a28";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(labelX + 5, labelY + 5, labelW - 10, labelH - 10);

    // Uppercase title
    ctx.fillStyle = "#161615";
    ctx.font = '600 18px ui-monospace, "SFMono-Regular", Menlo, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(title.toUpperCase(), width / 2, labelY + 14, labelW - 28);

    // Real Code 128 barcode
    const barcode = code128(title.toUpperCase());
    const barX = labelX + 18;
    const barY = labelY + 42;
    const barW = labelW - 36;
    const barH = 44;

    ctx.save();
    ctx.translate(barX, barY);
    ctx.scale(barW / barcode.width, barH);
    ctx.fillStyle = "#161615";
    ctx.fill(new Path2D(barcode.path));
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
