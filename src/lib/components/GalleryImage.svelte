<script lang="ts">
  import type { Picture } from "vite-imagetools";
  import { placeholderImage } from "$lib/placeholder";
  import GalleryFigure from "./GalleryFigure.svelte";

  interface Props {
    /** Image source — supports both @sveltejs/enhanced-img Picture objects and URL strings */
    src: Picture | string;
    /** Accessible description of the artwork */
    alt: string;
    /** Optional gallery placard text shown beneath the image */
    infoText?: string;
    /** Optional archival catalog number (e.g., "Fig. 01") */
    catalogNumber?: string;
    /** Optional museum mat/pedestal border around the image */
    framed?: boolean;
    /** Hang the media in a picture frame (moulding + passe-partout) */
    pictureFrame?: boolean;
    /** Name on a sticker on the back of the picture frame; makes it turnable (with `pictureFrame`) */
    backLabel?: string;
    /** Optional accessible identifier of the artwork for frame controls */
    itemLabel?: string;
    /** Position on the page: seeds the slightly random placement of the back's sticker */
    seed?: number;
    /** Loading strategy (defaults to "lazy") */
    loading?: "lazy" | "eager";
    /** Responsive sizes attribute when using enhanced images */
    sizes?: string;
    /** Intrinsic width for URL-string sources (reserves layout space before load) */
    width?: number;
    /** Intrinsic height for URL-string sources (reserves layout space before load) */
    height?: number;
    /**
     * Tiny blurred preview as a data URI (`?w=24&format=webp&quality=40&blur=0.6&inline`), shown
     * behind the image until it has loaded
     */
    placeholder?: string;
  }

  let {
    src,
    alt,
    infoText,
    catalogNumber,
    framed = false,
    pictureFrame = false,
    backLabel,
    itemLabel,
    seed,
    loading = "lazy",
    sizes = "(min-width: 1024px) 800px, 100vw",
    width,
    height,
    placeholder
  }: Props = $props();

  // The preview, blurred at display size; the aspect ratio comes from the image (enhanced) or the
  // width / height props (URL strings), a plain upscale if neither is known
  const style = $derived.by(() => {
    if (!placeholder) return undefined;
    const [w, h] = typeof src === "string" ? [width, height] : [src.img.w, src.img.h];
    return `background-image: ${w && h ? placeholderImage(placeholder, w, h) : `url(${placeholder})`}`;
  });
</script>

<GalleryFigure
  {infoText}
  {catalogNumber}
  {framed}
  {pictureFrame}
  {backLabel}
  itemLabel={itemLabel?.trim() || infoText?.trim() || alt.trim() || undefined}
  {seed}
>
  {#if typeof src === "string"}
    <img class="artwork-media" {src} {alt} {width} {height} {loading} {style} decoding="async" />
  {:else}
    <enhanced:img class="artwork-media" {src} {alt} {loading} {sizes} {style} decoding="async" />
  {/if}
</GalleryFigure>
