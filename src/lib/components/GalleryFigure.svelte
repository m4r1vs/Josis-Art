<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    /** Optional gallery placard text shown beneath the media */
    infoText?: string;
    /** Optional archival catalog number (e.g., "Fig. 01") */
    catalogNumber?: string;
    /** Optional museum mat/pedestal border around the media */
    framed?: boolean;
    /** The artwork media; give the media element the `artwork-media` class */
    children: Snippet;
    /** Optional trailing control rendered at the end of the placard */
    placardAction?: Snippet;
  }

  let { infoText, catalogNumber, framed = false, children, placardAction }: Props = $props();
</script>

<figure class="gallery-piece" class:is-framed={framed}>
  <div class="artwork-stage">
    {@render children()}
  </div>

  {#if infoText || catalogNumber || placardAction}
    <figcaption class="gallery-placard">
      {#if catalogNumber}
        <span class="placard-catalog">{catalogNumber}</span>
      {/if}
      {#if infoText}
        <span class="placard-info">{infoText}</span>
      {/if}
      {#if placardAction}
        <span class="placard-action">{@render placardAction()}</span>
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

  .artwork-stage :global(.artwork-media) {
    display: block;
    width: 100%;
    height: auto;
    object-fit: contain;
    border: 1px solid var(--border-color);
  }

  .is-framed .artwork-stage :global(.artwork-media) {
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

  .placard-action {
    margin-left: auto;
    flex-shrink: 0;
  }

  @media (forced-colors: active) {
    .artwork-stage :global(.artwork-media),
    .is-framed .artwork-stage,
    .gallery-placard {
      border-color: CanvasText;
    }
  }
</style>
