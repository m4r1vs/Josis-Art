/**
 * CSS `background-image` value for a tiny inline preview (a ~24px data URI): wraps it in an SVG
 * that blurs it at display resolution, so it reads as a soft wash rather than the blocky pixels
 * of a plain upscale. Only an image (no CSS `filter` on the element), so it is safe inside the
 * turnable frames' 3D chain.
 *
 * `width` / `height` give the aspect ratio (the artwork's, which the preview shares).
 */
export function placeholderImage(dataUri: string, width: number, height: number) {
  // A 100-unit-wide canvas: one preview pixel ≈ 4 units, the blur spans a little under one
  const w = 100;
  const h = Math.round((100 * height) / width);
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}'>` +
    `<filter id='b' x='0' y='0' width='1' height='1' color-interpolation-filters='sRGB'>` +
    `<feGaussianBlur stdDeviation='3' edgeMode='duplicate'/>` +
    // Keep the edges opaque where `edgeMode` is unsupported
    `<feComponentTransfer><feFuncA type='discrete' tableValues='1 1'/></feComponentTransfer>` +
    `</filter>` +
    `<image width='100%' height='100%' preserveAspectRatio='none' filter='url(#b)' href='${dataUri}'/>` +
    `</svg>`;
  const encoded = svg.replaceAll("#", "%23").replaceAll("<", "%3C").replaceAll(">", "%3E");
  return `url("data:image/svg+xml,${encoded}")`;
}
