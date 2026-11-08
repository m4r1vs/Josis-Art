<script lang="ts">
  import { tick, type Snippet } from "svelte";
  import { clickGuard } from "$lib/click-guard";
  import { m } from "$lib/paraglide/messages.js";
  import { swipe } from "$lib/swipe";

  interface Props {
    /** Text of the sticker on the back of the frame (the artwork's name) */
    label: string;
    /** The front: the framed artwork (GalleryFigure's `.artwork-stage`) */
    children: Snippet;
  }

  let { label, children }: Props = $props();

  const id = $props.id();

  // Accumulating half-turns (as on the business card): a swipe turns the frame the way the finger
  // moves, the visible side is the parity
  let turns = $state(0);
  let dragAngle = $state(0);
  let dragging = $state(false);
  const flipped = $derived(((turns % 2) + 2) % 2 === 1);

  let inner = $state<HTMLElement>();
  let frontButton = $state<HTMLButtonElement>();
  let backButton = $state<HTMLButtonElement>();

  async function flip(direction: 1 | -1 = 1) {
    const focusWasOnFrame = inner?.contains(document.activeElement) ?? false;
    turns += direction;
    if (!focusWasOnFrame) return;
    // The target side is `inert` until the DOM update
    await tick();
    (flipped ? backButton : frontButton)?.focus({ preventScroll: true });
  }

  const guard = clickGuard();

  function onFlipClick(event: MouseEvent) {
    if (guard.isClean(event)) flip(1);
  }

  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function onDrag(dx: number, width: number) {
    if (reducedMotion()) return;
    dragging = true;
    dragAngle = Math.max(-180, Math.min(180, (dx / width) * 180));
  }

  function onRelease(direction: -1 | 0 | 1) {
    dragging = false;
    dragAngle = 0;
    if (direction !== 0) flip(direction);
  }
</script>

<div
  class="turn-stage"
  class:is-dragging={dragging}
  style:--turn-angle="{turns * 180 + dragAngle}deg"
  {@attach swipe({ onDrag, onRelease })}
>
  <div class="turn-inner" bind:this={inner}>
    <div class="turn-face front" class:is-hidden={flipped} inert={flipped}>
      {@render children()}
      <button
        type="button"
        class="flip-hit"
        aria-label={m["frame.turn_over"]()}
        bind:this={frontButton}
        onpointerdown={guard.onpointerdown}
        onpointercancel={guard.onpointercancel}
        onclick={onFlipClick}
      ></button>
    </div>

    <!-- The back of the frame: raw-wood moulding, plywood backing, hanger and a name sticker -->
    <div class="turn-face back" class:is-hidden={!flipped} inert={!flipped}>
      <span class="hanger" aria-hidden="true"></span>
      <p class="sticker" id="{id}-label">{label}</p>
      <button
        type="button"
        class="flip-hit"
        aria-label={m["frame.turn_back"]()}
        aria-describedby="{id}-label"
        bind:this={backButton}
        onpointerdown={guard.onpointerdown}
        onpointercancel={guard.onpointercancel}
        onclick={onFlipClick}
      ></button>
    </div>

    <!-- Frame depth: a Y-axis turn only ever shows the left and right sides -->
    <span class="edge edge-left" aria-hidden="true"></span>
    <span class="edge edge-right" aria-hidden="true"></span>
  </div>
</div>

<style>
  .turn-stage {
    /* Fixed wood colours: the back of a frame looks the same in dark mode, only dimmer */
    --wood: #c9a477;
    --wood-shade: #a98257;
    --plywood: #dcc09a;
    --sticker: #f7f3ea;
    --sticker-ink: #24201b;
    /* Plywood grain: wide tile (wider than any frame, so no visible repeat), stretched noise */
    --plywood-texture: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1200' height='400'%3E%3Cfilter id='p' color-interpolation-filters='sRGB'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.003 0.2' numOctaves='3' seed='4' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .45 0 0 0 0 .3 0 0 0 0 .16 0 0 0 1.25 -.5'/%3E%3C/filter%3E%3Cfilter id='g' color-interpolation-filters='sRGB'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .4 0 0 0 0 .28 0 0 0 0 .15 0 0 0 .5 -.2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23p)'/%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E");
    /* A frame is a few centimetres deep */
    --frame-depth: clamp(6px, 3cqi, 16px);

    perspective: 1600px;
    /* Horizontal one-finger pans turn the frame, vertical ones scroll the page */
    touch-action: pan-y pinch-zoom;
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme="light"])) .turn-stage {
      --wood: #a58763;
      --wood-shade: #866a4a;
      --plywood: #b59f80;
      --sticker: #e4ded2;
    }
  }

  :global(:root[data-theme="dark"]) .turn-stage {
    --wood: #a58763;
    --wood-shade: #866a4a;
    --plywood: #b59f80;
    --sticker: #e4ded2;
  }

  /* No opacity < 1, filter or non-visible overflow here: it would flatten preserve-3d */
  .turn-inner {
    position: relative;
    display: grid;
    transform: rotateY(var(--turn-angle));
    transform-style: preserve-3d;
    transition: transform 0.7s cubic-bezier(0.2, 0.7, 0.2, 1);
  }

  .is-dragging .turn-inner {
    transition-duration: 80ms;
  }

  /* A slight turn on hover hints that the frame can be turned over */
  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    .turn-stage:not(.is-dragging):hover .turn-inner {
      transform: rotateY(calc(var(--turn-angle) + 7deg));
    }
  }

  /* Both sides share the grid cell, so the back always has the frame's exact size and shape */
  .turn-face {
    grid-area: 1 / 1;
    position: relative;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
    transform: translateZ(calc(var(--frame-depth) / 2));
  }

  /* WebKit doesn't hide composited descendants (images, video) of a back-facing side */
  .turn-face :global(:is(.artwork-stage, picture, img, video)),
  .turn-face > * {
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
  }

  .turn-face.is-hidden {
    pointer-events: none;
  }

  .flip-hit {
    position: absolute;
    inset: 0;
    z-index: 1;
    border: 0;
    background: transparent;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }

  .flip-hit:focus-visible {
    outline: 2px solid var(--accent-color);
    outline-offset: 4px;
  }

  .turn-face.back {
    display: grid;
    place-items: center;
    padding: 12%;
    overflow: clip;
    border: calc(var(--frame-width, 6px) * 1.8) solid var(--wood);
    border-top-color: color-mix(in srgb, var(--wood) 88%, white);
    border-bottom-color: var(--wood-shade);
    background:
      var(--plywood-texture) 0 0 / 1200px 400px,
      var(--plywood);
    box-shadow:
      inset 0 0 0 1px rgb(60 40 20 / 0.25),
      inset 0 0 1.5rem rgb(60 40 20 / 0.18),
      var(--frame-shadow);
    transform: rotateY(180deg) translateZ(calc(var(--frame-depth) / 2));
  }

  /* Sawtooth hanger near the top edge */
  .hanger {
    position: absolute;
    top: 7%;
    left: 50%;
    width: clamp(1.5rem, 14cqi, 3rem);
    height: clamp(5px, 1.6cqi, 8px);
    translate: -50% 0;
    background: repeating-linear-gradient(90deg, #77736c 0 2px, #9a968e 2px 4px);
    border-radius: 1px;
    box-shadow: 0 1px 1px rgb(0 0 0 / 0.3);
  }

  .sticker {
    max-width: 100%;
    padding: clamp(0.4rem, 2.6cqi, 0.8rem) clamp(0.7rem, 4.5cqi, 1.3rem);
    rotate: -2deg;
    background: var(--sticker);
    color: var(--sticker-ink);
    font-size: clamp(0.9375rem, 5cqi, 1.375rem);
    font-style: italic;
    line-height: 1.25;
    text-align: center;
    overflow-wrap: anywhere;
    box-shadow:
      0 1px 1px rgb(40 28 16 / 0.25),
      0 2px 6px -2px rgb(40 28 16 / 0.35);
  }

  .edge {
    position: absolute;
    inset-block: 0;
    width: var(--frame-depth);
    pointer-events: none;
    background: linear-gradient(90deg, var(--frame-lo), var(--frame-mid) 35%, var(--wood-shade));
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
  }

  .edge-left {
    left: calc(var(--frame-depth) / -2);
    transform: rotateY(-90deg);
  }

  .edge-right {
    right: calc(var(--frame-depth) / -2);
    transform: rotateY(90deg);
  }

  /* No rotation: the sides crossfade */
  @media (prefers-reduced-motion: reduce) {
    .turn-inner {
      transform: none;
      transition: none;
    }

    .turn-face,
    .turn-face.back {
      transform: none;
      transition:
        opacity 0.15s ease,
        visibility 0s;
    }

    .turn-face.is-hidden {
      opacity: 0;
      visibility: hidden;
      transition:
        opacity 0.15s ease,
        visibility 0s linear 0.15s;
    }

    .edge {
      display: none;
    }
  }

  @media (forced-colors: active) {
    .edge,
    .hanger {
      display: none;
    }

    .turn-face.back {
      border: 1px solid CanvasText;
      background: Canvas;
      box-shadow: none;
    }

    .sticker {
      border: 1px solid CanvasText;
      box-shadow: none;
    }

    .flip-hit:focus-visible {
      outline-color: Highlight;
    }
  }
</style>
