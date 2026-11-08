<script lang="ts">
  import { onMount } from "svelte";
  import { m } from "$lib/paraglide/messages.js";
  import GalleryFigure from "./GalleryFigure.svelte";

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
    /** Hang the media in a picture frame (moulding + passe-partout) */
    pictureFrame?: boolean;
    /** Name on a sticker on the back of the picture frame; makes it turnable (with `pictureFrame`) */
    backLabel?: string;
    /** Intrinsic video width (reserves layout space before metadata loads) */
    width?: number;
    /** Intrinsic video height (reserves layout space before metadata loads) */
    height?: number;
  }

  let {
    src,
    infoText,
    catalogNumber,
    poster,
    ariaLabel,
    framed = false,
    pictureFrame = false,
    backLabel,
    width,
    height
  }: Props = $props();

  let video: HTMLVideoElement;
  let paused = $state(true);
  let computedAriaLabel = $derived(ariaLabel ?? infoText ?? m["video.default_label"]());

  // Set once the visitor pauses by hand; scrolling back into view then won't restart the loop
  let pausedByVisitor = false;

  // Loop silently while on screen (so off-screen videos aren't downloaded or decoded), and only
  // for visitors who have not asked for reduced motion
  onMount(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) video.pause();
        else if (!pausedByVisitor) video.play().catch(() => {});
      },
      { threshold: 0.25 }
    );
    observer.observe(video);
    return () => observer.disconnect();
  });

  function togglePlayback() {
    pausedByVisitor = !paused;
    paused = !paused;
  }
</script>

<GalleryFigure {infoText} {catalogNumber} {framed} {pictureFrame} {backLabel}>
  <video
    bind:this={video}
    bind:paused
    class="artwork-media"
    {src}
    {poster}
    {width}
    {height}
    loop
    muted
    playsinline
    disablepictureinpicture
    preload="metadata"
    aria-label={computedAriaLabel}
  ></video>

  {#snippet placardAction()}
    <button type="button" class="playback-toggle" onclick={togglePlayback}>
      {paused ? m["video.play"]() : m["video.pause"]()}
    </button>
  {/snippet}
</GalleryFigure>

<style>
  .artwork-media {
    background-color: var(--surface-color);
  }

  .playback-toggle {
    min-height: 1.5rem;
    padding: 0 0.25rem;
    border: none;
    background: none;
    font-family: var(--font-mono);
    font-size: 0.75rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--muted-color);
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
  }

  .playback-toggle:hover {
    color: var(--accent-color);
  }

  .playback-toggle:focus-visible {
    outline: 2px solid var(--accent-color);
    outline-offset: 2px;
  }
</style>
