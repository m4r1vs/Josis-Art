<script lang="ts">
  import type { Snippet } from "svelte";
  import TurnableFrame from "./TurnableFrame.svelte";

  interface Props {
    /** Optional gallery placard text shown beneath the media */
    infoText?: string;
    /** Optional archival catalog number (e.g., "Fig. 01") */
    catalogNumber?: string;
    /** Optional museum mat/pedestal border around the media */
    framed?: boolean;
    /**
     * Hang the media in a picture frame: moulding + passe-partout (`--frame-mat` sets the mat
     * width, `0px` for none; `--frame-ratio` gives the mat window a fixed aspect ratio)
     */
    pictureFrame?: boolean;
    /**
     * Name on a sticker on the back of the picture frame; makes the frame turnable (click, Enter
     * or swipe). Only with `pictureFrame`
     */
    backLabel?: string;
    /** Optional accessible identifier of the artwork or film for turnable frame controls */
    itemLabel?: string;
    /** Position on the page: seeds the slightly random placement of the back's sticker */
    seed?: number;
    /** What the turned frame shows: a wooden picture-frame back, or a television's back (films) */
    back?: "wood" | "television";
    /** The artwork media; give the media element the `artwork-media` class */
    children: Snippet;
    /** Optional trailing control rendered at the end of the placard */
    placardAction?: Snippet;
    /** A control on the back of a turnable `television` (instead of the placard) */
    backAction?: Snippet;
  }

  let {
    infoText,
    catalogNumber,
    framed = false,
    pictureFrame = false,
    backLabel,
    itemLabel,
    back = "wood",
    seed,
    children,
    placardAction,
    backAction
  }: Props = $props();
</script>

{#snippet stage()}
  <div class="artwork-stage">
    {#if pictureFrame}
      <div class="frame-window">
        {@render children()}
      </div>
    {:else}
      {@render children()}
    {/if}
  </div>
{/snippet}

<figure class="gallery-piece" class:is-framed={framed} class:is-picture-framed={pictureFrame}>
  {#if pictureFrame && backLabel !== undefined}
    <TurnableFrame label={backLabel} {itemLabel} {back} {backAction} {seed}>
      {@render stage()}
    </TurnableFrame>
  {:else}
    {@render stage()}
  {/if}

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
    /* While loading: an optional inline preview (`placeholder` prop, a background image on the
       media element itself, so it covers exactly the artwork's box and never the mat band of a
       `--frame-ratio` window), and no alt text painted over it (it stays in the accessibility
       tree). The preview is blurred at build time: a CSS filter would give the media its own
       compositor layer inside the turnable frame's 3D chain */
    background-position: center;
    background-size: cover;
    background-repeat: no-repeat;
    color: transparent;
  }

  .is-framed .artwork-stage :global(.artwork-media) {
    border: none;
  }

  /* Picture frame: the moulding is a real border (four shades meet in mitred corners, lit from
     above), the mat is padding; shadows only add depth, so forced colors keeps a double rule */
  /* The widths live on the figure, so the back of a turnable frame can match them */
  .is-picture-framed {
    --frame-width: clamp(4px, 1.6cqi, 9px);
    --mat-width: var(--frame-mat, clamp(14px, 7cqi, 40px));
    container-type: inline-size;
  }

  .is-picture-framed .artwork-stage {
    padding: var(--mat-width) var(--mat-width) calc(var(--mat-width) * 1.15);
    border: var(--frame-width) solid var(--frame-mid);
    border-top-color: var(--frame-hi);
    border-bottom-color: var(--frame-lo);
    background-color: var(--mat-color);
    box-shadow:
      inset 0 0 0 1px rgba(0, 0, 0, 0.2),
      inset 0 3px 5px -2px rgba(0, 0, 0, 0.2),
      var(--frame-shadow);
  }

  .frame-window {
    display: flex;
    flex-direction: column;
    justify-content: center;
    aspect-ratio: var(--frame-ratio, auto);
  }

  .is-picture-framed .artwork-stage :global(.artwork-media) {
    border: none;
  }

  /* Fill under the preview while loading, and the cut edge of the mat around the window */
  .is-picture-framed .artwork-stage :global(img.artwork-media) {
    background-color: var(--surface-color);
    box-shadow: 0 0 0 1px var(--mat-core);
  }

  .is-picture-framed .artwork-stage :global(video.artwork-media) {
    background-color: #0d0d0c;
  }

  .is-picture-framed .gallery-placard {
    margin-top: 0.875rem;
    padding-top: 0;
    border-top: none;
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

    .is-picture-framed .artwork-stage {
      border-width: 1px;
      border-color: CanvasText;
    }

    .is-picture-framed .artwork-stage :global(.artwork-media) {
      outline: 1px solid CanvasText;
    }
  }
</style>
