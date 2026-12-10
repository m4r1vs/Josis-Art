<script lang="ts">
  import { onMount, tick } from "svelte";
  import type { Picture } from "vite-imagetools";
  import { m } from "$lib/paraglide/messages.js";
  import { placeholderImage } from "$lib/placeholder";
  import { registerVideo, type VideoBudgetController } from "$lib/video-budget";
  import GalleryFigure from "./GalleryFigure.svelte";

  interface Props {
    /** Video source URL */
    src: string;
    /** Optional 720p mobile video source URL used on viewports <= 767px */
    mobileSrc?: string;
    /** Optional gallery placard text shown beneath the video */
    infoText?: string;
    /** Optional archival catalog number (e.g., "Fig. 04") */
    catalogNumber?: string;
    /** Optional poster image — supports both @sveltejs/enhanced-img Picture objects and URL strings */
    poster?: Picture | string;
    /** Responsive sizes attribute when using enhanced poster images */
    sizes?: string;
    /** Accessible description for screen readers */
    ariaLabel?: string;
    /** Optional museum mat/pedestal border around the video */
    framed?: boolean;
    /** Hang the media in a picture frame (moulding + passe-partout) */
    pictureFrame?: boolean;
    /** Name on a sticker on the back of the picture frame; makes it turnable (with `pictureFrame`) */
    backLabel?: string;
    /** Position on the page: seeds the slightly random placement of the back's sticker */
    seed?: number;
    /** Intrinsic video width (reserves layout space before metadata loads) */
    width?: number;
    /** Intrinsic video height (reserves layout space before metadata loads) */
    height?: number;
    /** Tiny blurred preview as a data URI, shown behind the video until the poster has loaded */
    placeholder?: string;
  }

  let {
    src,
    mobileSrc,
    infoText,
    catalogNumber,
    poster,
    sizes = "(min-width: 1024px) 800px, 100vw",
    ariaLabel,
    framed = false,
    pictureFrame = false,
    backLabel,
    seed,
    width,
    height,
    placeholder
  }: Props = $props();

  let video: HTMLVideoElement;
  let paused = $state(true);
  let isMobile = $state(false);
  let shouldLoad = $state(false);
  let preload = $state<"none" | "metadata">("none");
  let hasLoadedData = $state(false);
  let controller: VideoBudgetController | undefined;

  let computedAriaLabel = $derived(ariaLabel ?? infoText ?? m["video.default_label"]());
  const activeSrc = $derived(isMobile && mobileSrc ? mobileSrc : src);

  // Select the 720p mobile encode on small viewports, defer attaching the video src until near
  // the viewport, and coordinate playback via video-budget so only the most-visible film plays at once
  onMount(() => {
    const mobileQuery = window.matchMedia("(max-width: 767px)");
    isMobile = mobileQuery.matches;
    const onMobileChange = (event: MediaQueryListEvent) => {
      isMobile = event.matches;
    };
    mobileQuery.addEventListener("change", onMobileChange);

    const autoplay = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let playRequested = false;

    controller = registerVideo({
      element: video,
      autoplay,
      play: () => {
        playRequested = true;
        if (!shouldLoad) {
          shouldLoad = true;
          void tick().then(() => {
            if (video && playRequested) {
              video.play().catch(() => {});
            }
          });
        } else {
          video.play().catch(() => {});
        }
      },
      pause: () => {
        playRequested = false;
        video.pause();
      }
    });

    // For reduced motion with a poster, skip attaching src on scroll so zero MP4 bytes download
    // until the visitor clicks Play. Without a poster, fetch metadata near the viewport so the
    // frame does not stay blank.
    let proximityObserver: IntersectionObserver | undefined;
    if (autoplay || !poster) {
      proximityObserver = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          if (!autoplay) {
            preload = "metadata";
          }
          shouldLoad = true;
          proximityObserver?.disconnect();
        },
        { rootMargin: "250px 0px", threshold: 0 }
      );
      proximityObserver.observe(video);
    }

    const visibilityObserver = new IntersectionObserver(
      ([entry]) => {
        const visible = entry.isIntersecting && entry.intersectionRatio >= 0.25;
        controller?.updateVisibility(visible, entry.intersectionRatio);
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1] }
    );
    visibilityObserver.observe(video);

    return () => {
      mobileQuery.removeEventListener("change", onMobileChange);
      proximityObserver?.disconnect();
      visibilityObserver.disconnect();
      controller?.unregister();
      controller = undefined;
    };
  });

  // Turnable frames show a television's back, where Play / Pause becomes a button on the casing
  const turnable = $derived(pictureFrame && backLabel !== undefined);

  async function togglePlayback() {
    if (paused) {
      if (!shouldLoad) {
        shouldLoad = true;
        await tick();
      }
      if (controller) {
        controller.requestManualPlay();
      } else {
        video.play().catch(() => {});
      }
    } else if (controller) {
      controller.markPausedByVisitor();
    } else {
      video.pause();
    }
  }
</script>

{#snippet placardButton()}
  <button type="button" class="playback-toggle" onclick={togglePlayback}>
    {paused ? m["video.play"]() : m["video.pause"]()}
  </button>
{/snippet}

<!-- A push button with an embossed label and a status light, on the television's back -->
{#snippet casingButton()}
  <button type="button" class="tv-button" class:is-playing={!paused} onclick={togglePlayback}>
    <span class="tv-button-cap" aria-hidden="true"><span class="tv-button-icon"></span></span>
    <!-- Both words share one cell, so the button keeps the longer one's width when the action
         changes; the hidden one is left out of the accessible name -->
    <span class="tv-button-label">
      <span class:is-current={paused}>{m["video.play"]()}</span>
      <span class:is-current={!paused}>{m["video.pause"]()}</span>
    </span>
    <span class="tv-led" aria-hidden="true"></span>
  </button>
{/snippet}

<!-- Turned over, a film shows the back of a television rather than a wooden frame -->
<GalleryFigure
  {infoText}
  {catalogNumber}
  {framed}
  {pictureFrame}
  {backLabel}
  {seed}
  back="television"
  placardAction={turnable ? undefined : placardButton}
  backAction={turnable ? casingButton : undefined}
>
  <div class="video-frame">
    <video
      bind:this={video}
      bind:paused
      class="artwork-media"
      src={shouldLoad ? activeSrc : undefined}
      {width}
      {height}
      style:background-image={placeholder
        ? placeholderImage(placeholder, width ?? 16, height ?? 9)
        : undefined}
      loop
      muted
      playsinline
      disablepictureinpicture
      {preload}
      aria-label={computedAriaLabel}
      onloadeddata={() => (hasLoadedData = true)}
    ></video>
    {#if poster && !hasLoadedData}
      <div class="video-poster" aria-hidden="true">
        {#if typeof poster === "string"}
          <img src={poster} alt="" loading="lazy" decoding="async" />
        {:else}
          <enhanced:img src={poster} alt="" {sizes} loading="lazy" decoding="async" />
        {/if}
      </div>
    {/if}
  </div>
</GalleryFigure>

<style>
  .video-frame {
    position: relative;
    width: 100%;
  }

  .video-poster {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .video-poster :global(picture),
  .video-poster :global(img) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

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

  /* Casing button: a round rubber cap in a recessed well, lit from above; it sinks when pressed.
     Sized with the frame (the figure is an inline-size container) */
  .tv-button {
    --cap: clamp(18px, 4cqi, 32px);
    display: flex;
    align-items: center;
    gap: clamp(0.35rem, 1.2cqi, 0.6rem);
    padding: 0;
    border: 0;
    background: none;
    color: #8f8f95;
    font-family: var(--font-mono);
    font-size: clamp(0.5625rem, 1.4cqi, 0.75rem);
    font-weight: 700;
    letter-spacing: 0.14em;
    line-height: 1;
    text-transform: uppercase;
    /* Moulded into the plastic */
    text-shadow:
      0 -1px 0 rgb(0 0 0 / 0.7),
      0 1px 0 rgb(255 255 255 / 0.08);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }

  .tv-button-label {
    display: grid;
  }

  .tv-button-label > span {
    grid-area: 1 / 1;
    visibility: hidden;
  }

  .tv-button-label > .is-current {
    visibility: visible;
  }

  .tv-button-cap {
    display: grid;
    place-items: center;
    width: var(--cap);
    aspect-ratio: 1;
    border-radius: 50%;
    background: radial-gradient(circle at 50% 30%, #505056, #2c2c30 65%, #222225);
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.16),
      inset 0 -1px 1px rgb(0 0 0 / 0.5),
      0 2px 2px rgb(0 0 0 / 0.65),
      0 0 0 clamp(2px, 0.5cqi, 4px) #121214,
      0 0 0 calc(clamp(2px, 0.5cqi, 4px) + 1px) rgb(255 255 255 / 0.07);
    transition:
      translate 80ms ease,
      box-shadow 80ms ease;
  }

  /* The action's symbol: two bars (pause) while playing, a triangle (play) while paused */
  .tv-button-icon {
    width: 38%;
    aspect-ratio: 1;
    background: #c4c4c9;
    clip-path: polygon(18% 0, 100% 50%, 18% 100%);
  }

  .tv-button.is-playing .tv-button-icon {
    clip-path: polygon(
      8% 0,
      38% 0,
      38% 100%,
      8% 100%,
      8% 0,
      62% 0,
      92% 0,
      92% 100%,
      62% 100%,
      62% 0
    );
  }

  .tv-button:hover {
    color: #a9a9af;
  }

  .tv-button:active .tv-button-cap {
    translate: 0 1px;
    background: radial-gradient(circle at 50% 35%, #46464b, #28282b 65%, #1f1f22);
    box-shadow:
      inset 0 1px 2px rgb(0 0 0 / 0.55),
      0 1px 0 rgb(0 0 0 / 0.6),
      0 0 0 clamp(2px, 0.5cqi, 4px) #121214,
      0 0 0 calc(clamp(2px, 0.5cqi, 4px) + 1px) rgb(255 255 255 / 0.07);
  }

  .tv-button:focus-visible {
    outline: 2px solid var(--accent-color);
    outline-offset: 4px;
  }

  /* Status light: green while the film plays */
  .tv-led {
    width: clamp(4px, 0.8cqi, 7px);
    aspect-ratio: 1;
    border-radius: 50%;
    background: #2b3a2d;
    box-shadow: inset 0 1px 1px rgb(0 0 0 / 0.6);
  }

  .tv-button.is-playing .tv-led {
    background: #5fe07a;
    box-shadow:
      0 0 4px 1px rgb(95 224 122 / 0.7),
      inset 0 -1px 1px rgb(0 0 0 / 0.25);
  }

  @media (prefers-reduced-motion: reduce) {
    .tv-button-cap {
      transition: none;
    }
  }

  @media (forced-colors: active) {
    .tv-button {
      padding: 0.25rem 0.5rem;
      border: 1px solid ButtonText;
      color: ButtonText;
    }

    .tv-button-cap,
    .tv-led {
      display: none;
    }
  }
</style>
