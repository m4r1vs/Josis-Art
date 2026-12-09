<script lang="ts">
  import { onMount } from "svelte";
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
    /** Defer mounting the image until it approaches the viewport via IntersectionObserver */
    defer?: boolean;
    /** IntersectionObserver rootMargin used when `defer` is enabled */
    deferMargin?: string;
  }

  let {
    src,
    alt,
    infoText,
    catalogNumber,
    framed = false,
    pictureFrame = false,
    backLabel,
    seed,
    loading = "lazy",
    sizes = "(min-width: 1024px) 800px, 100vw",
    width,
    height,
    placeholder,
    defer = false,
    deferMargin = "100px 0px"
  }: Props = $props();

  let visible = $state(false);
  let placeholderEl = $state<HTMLDivElement>();
  const showImage = $derived(!defer || visible);

  const dimensions = $derived<[number | undefined, number | undefined]>(
    typeof src === "string" ? [width, height] : [src.img.w, src.img.h]
  );

  // The preview, blurred at display size; the aspect ratio comes from the image (enhanced) or the
  // width / height props (URL strings), a plain upscale if neither is known
  const style = $derived.by(() => {
    if (!placeholder) return undefined;
    const [w, h] = dimensions;
    return `background-image: ${w && h ? placeholderImage(placeholder, w, h) : `url(${placeholder})`}`;
  });

  const placeholderStyle = $derived.by(() => {
    const [w, h] = dimensions;
    const parts: string[] = [];
    if (w && h) parts.push(`aspect-ratio: ${w} / ${h}`);
    if (style) parts.push(style);
    return parts.length > 0 ? parts.join("; ") : undefined;
  });

  onMount(() => {
    if (!defer || visible) return;
    if (typeof IntersectionObserver === "undefined" || !placeholderEl) {
      visible = true;
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          visible = true;
          observer.disconnect();
        }
      },
      { rootMargin: deferMargin }
    );
    observer.observe(placeholderEl);
    return () => observer.disconnect();
  });
</script>

{#snippet media(imgLoading: "lazy" | "eager")}
  {#if typeof src === "string"}
    <img
      class="artwork-media"
      {src}
      {alt}
      {width}
      {height}
      loading={imgLoading}
      {style}
      decoding="async"
    />
  {:else}
    <enhanced:img
      class="artwork-media"
      {src}
      {alt}
      loading={imgLoading}
      {sizes}
      {style}
      decoding="async"
    />
  {/if}
{/snippet}

<GalleryFigure {infoText} {catalogNumber} {framed} {pictureFrame} {backLabel} {seed}>
  {#if showImage}
    {@render media(defer ? "eager" : loading)}
  {:else}
    <div
      bind:this={placeholderEl}
      class="artwork-media artwork-placeholder"
      role="img"
      aria-label={alt}
      style={placeholderStyle}
    >
      <noscript>
        {@render media(loading)}
      </noscript>
    </div>
  {/if}
</GalleryFigure>
