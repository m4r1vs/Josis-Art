<script lang="ts">
  import type { Picture } from "vite-imagetools";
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
    /** Loading strategy (defaults to "lazy") */
    loading?: "lazy" | "eager";
    /** Responsive sizes attribute when using enhanced images */
    sizes?: string;
    /** Intrinsic width for URL-string sources (reserves layout space before load) */
    width?: number;
    /** Intrinsic height for URL-string sources (reserves layout space before load) */
    height?: number;
  }

  let {
    src,
    alt,
    infoText,
    catalogNumber,
    framed = false,
    pictureFrame = false,
    backLabel,
    loading = "lazy",
    sizes = "(min-width: 1024px) 800px, 100vw",
    width,
    height
  }: Props = $props();
</script>

<GalleryFigure {infoText} {catalogNumber} {framed} {pictureFrame} {backLabel}>
  {#if typeof src === "string"}
    <img class="artwork-media" {src} {alt} {width} {height} {loading} decoding="async" />
  {:else}
    <enhanced:img class="artwork-media" {src} {alt} {loading} {sizes} />
  {/if}
</GalleryFigure>
