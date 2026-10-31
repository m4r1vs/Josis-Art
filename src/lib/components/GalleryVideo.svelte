<script lang="ts">
  interface Props {
    /** Video source URL */
    src: string;
    /** Optional gallery placard text shown beneath the video */
    infoText?: string;
    /** Optional archival catalog number (e.g., "Fig. 04") */
    catalogNumber?: string;
    /** Optional poster image URL */
    poster?: string;
    /** Accessible description for screen readers */
    ariaLabel?: string;
    /** Optional museum mat/pedestal border around the video */
    framed?: boolean;
  }

  let { src, infoText, catalogNumber, poster, ariaLabel, framed = false }: Props = $props();

  let hasPlacard = $derived(Boolean(infoText || catalogNumber));
  let computedAriaLabel = $derived(ariaLabel ?? infoText ?? "Gallery video installation");
</script>

<figure class="gallery-piece" class:is-framed={framed}>
  <div class="artwork-stage">
    <video
      class="artwork-media"
      {src}
      {poster}
      autoplay
      loop
      muted
      playsinline
      disablepictureinpicture
      preload="metadata"
      aria-label={computedAriaLabel}
    >
      <track kind="captions" />
    </video>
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

  .artwork-media {
    display: block;
    width: 100%;
    height: auto;
    object-fit: contain;
    border: 1px solid var(--border-color);
    background-color: var(--surface-color);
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
