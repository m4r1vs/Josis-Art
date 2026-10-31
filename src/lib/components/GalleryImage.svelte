<script lang="ts">
  import type { Picture } from "vite-imagetools";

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
    /** Loading strategy (defaults to "lazy") */
    loading?: "lazy" | "eager";
    /** Responsive sizes attribute when using enhanced images */
    sizes?: string;
  }

  let {
    src,
    alt,
    infoText,
    catalogNumber,
    framed = false,
    loading = "lazy",
    sizes = "(min-width: 1024px) 800px, 100vw"
  }: Props = $props();

  let hasPlacard = $derived(Boolean(infoText || catalogNumber));
</script>

<figure class="gallery-piece" class:is-framed={framed}>
  <div class="artwork-stage">
    {#if typeof src === "string"}
      <img class="artwork-media" {src} {alt} {loading} decoding="async" />
    {:else}
      <enhanced:img class="artwork-media" {src} {alt} {loading} {sizes} />
    {/if}
  </div>

  {#if hasPlacard}
    <figcaption class="gallery-placard">
      {#if catalogNumber}
        <span class="placard-catalog">{catalogNumber}</span>
      {/if}
      {#if infoText}
        <span class="placard-info">{infoText}</span>
      {/if}
    </figcaption>
  {/if}
</figure>

<style>
  .gallery-piece {
    display: flex;
    flex-direction: column;
    width: 100%;
    margin: 0;
  }

  .artwork-stage {
    position: relative;
    width: 100%;
    background-color: transparent;
    line-height: 0;
    transition:
      background-color 0.2s ease,
      border-color 0.2s ease;
  }

  .is-framed .artwork-stage {
    background-color: var(--surface-color);
    border: 1px solid var(--border-color);
    padding: clamp(1.25rem, 4vw, 3rem);
  }

  .artwork-stage :global(picture) {
    display: block;
    width: 100%;
  }

  .artwork-media {
    display: block;
    width: 100%;
    height: auto;
    object-fit: contain;
    border: 1px solid var(--border-color);
  }

  .is-framed .artwork-media {
    border: none;
  }

  .gallery-placard {
    display: flex;
    align-items: baseline;
    gap: 0.75rem;
    margin-top: 0.75rem;
    padding-top: 0.5rem;
    border-top: 1px solid var(--border-color);
    font-family: var(--font-serif);
    font-size: 0.9375rem;
    line-height: 1.45;
    color: var(--muted-color);
  }

  .placard-catalog {
    font-family: var(--font-mono);
    font-size: 0.75rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--muted-color);
    flex-shrink: 0;
  }

  .placard-info {
    font-style: italic;
    color: var(--text-color);
  }

  @media (forced-colors: active) {
    .artwork-media,
    .is-framed .artwork-stage,
    .gallery-placard {
      border-color: CanvasText;
    }
  }
</style>
