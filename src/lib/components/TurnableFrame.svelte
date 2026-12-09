<script lang="ts">
  import { onMount, tick, type Snippet } from "svelte";
  import { clickGuard } from "$lib/click-guard";
  import { code128 } from "$lib/code128";
  import { m } from "$lib/paraglide/messages.js";
  import { swipe } from "$lib/swipe";
  import { tilt } from "$lib/tilt.svelte";
  import { getExhibitionContext } from "$lib/webgl/exhibition-context.svelte";

  const exhibition = getExhibitionContext();

  interface Props {
    /** Text of the sticker on the back of the frame (the artwork's name) */
    label: string;
    /** The back: a picture frame's (raw wood, plywood, hanger) or a flat-screen television's */
    back?: "wood" | "television";
    /** The front: the framed artwork (GalleryFigure's `.artwork-stage`) */
    children: Snippet;
    /** A control on the television's back (the film's Play / Pause button); only with `television` */
    backAction?: Snippet;
    /**
     * The picture's position on the page: seeds the sticker's slightly random tilt and offset, so
     * every frame's sticker sits a little differently, but at the same place on every load
     */
    seed?: number;
  }

  let { label, back = "wood", children, backAction, seed = 0 }: Props = $props();

  /** Deterministic pseudo-random numbers in [0, 1) (mulberry32: integer maths, so the server and
   * every browser agree and hydration matches) */
  function random(seed: number) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // One stream per piece: the sticker, stuck on by hand (tilted −5…4°, shifted ±12% of the frame
  // width sideways and from a little above to well below the middle; `cqi`: the figure is the
  // container), then the plywood board it is stuck on (its own cut of the grain, anywhere in the
  // 1200 × 400 texture tile, and a slightly lighter or darker sheet). Keep the order: appending
  // draws leaves the earlier values as they are
  const placement = $derived.by(() => {
    const next = random(seed + 1);
    const sticker = {
      rotate: `${(-5 + next() * 9).toFixed(2)}deg`,
      x: `${((next() - 0.5) * 24).toFixed(2)}cqi`,
      y: `${(-6 + next() * 20).toFixed(2)}cqi`
    };
    const shade = (next() - 0.5) * 12;
    const board = {
      offset: `${Math.floor(next() * 1200)}px ${Math.floor(next() * 400)}px`,
      tint: `${shade < 0 ? "black" : "white"} ${Math.abs(shade).toFixed(1)}%`
    };
    return { sticker, board };
  });

  // The rating label's barcode really encodes the name (Code 128)
  const barcode = $derived(back === "television" ? code128(label) : undefined);

  const id = $props.id();

  // Accumulating half-turns (as on the business card): a swipe turns the frame the way the finger
  // moves, the visible side is the parity
  let turns = $state(0);
  let dragAngle = $state(0);
  let dragging = $state(false);
  let hovered = $state(false);
  const flipped = $derived(((turns % 2) + 2) % 2 === 1);

  let stageEl = $state<HTMLElement>();
  let inner = $state<HTMLElement>();
  let frontButton = $state<HTMLButtonElement>();
  let backButton = $state<HTMLButtonElement>();

  async function flip(direction: 1 | -1 = 1) {
    const focusWasOnFrame = inner?.contains(document.activeElement) ?? false;
    turns += direction;
    exhibition?.requestRender();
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
    exhibition?.requestRender();
  }

  function onRelease(direction: -1 | 0 | 1) {
    dragging = false;
    dragAngle = 0;
    if (direction !== 0) flip(direction);
    else exhibition?.requestRender();
  }

  onMount(() => {
    if (!exhibition || !stageEl) return;

    const getMediaEl = () =>
      stageEl?.querySelector<HTMLImageElement | HTMLVideoElement>(".artwork-media") ?? null;
    const getBackButtonEl = () => stageEl?.querySelector<HTMLButtonElement>(".tv-button") ?? null;

    let tvBtnHovered = false;
    let tvBtnPressed = false;

    const unregister = exhibition.registerFrame({
      id,
      stageEl,
      back,
      label,
      seed,
      getMediaEl,
      getTurns: () => turns,
      getDragAngle: () => dragAngle,
      isDragging: () => dragging,
      isHovered: () => hovered,
      isFlipped: () => flipped,
      isVideoPaused: () => {
        const el = getMediaEl();
        return el instanceof HTMLVideoElement ? el.paused : true;
      },
      getPosterUrl: () => {
        const el = getMediaEl();
        return el instanceof HTMLVideoElement ? el.poster || undefined : undefined;
      },
      getBackButtonEl,
      isBackButtonHovered: () => tvBtnHovered,
      isBackButtonPressed: () => tvBtnPressed
    });

    const mediaEl = getMediaEl();
    const backBtnEl = back === "television" ? getBackButtonEl() : null;
    const onMediaReady = () => exhibition.markMediaDirty(id);
    const onVideoStateChange = () => {
      exhibition.markBackDirty(id);
      exhibition.requestRender();
    };
    const onTvBtnEnter = () => {
      tvBtnHovered = true;
      exhibition.markBackDirty(id);
    };
    const onTvBtnLeave = () => {
      tvBtnHovered = false;
      tvBtnPressed = false;
      exhibition.markBackDirty(id);
    };
    const onTvBtnDown = () => {
      tvBtnPressed = true;
      exhibition.markBackDirty(id);
    };
    const onTvBtnUp = () => {
      tvBtnPressed = false;
      exhibition.markBackDirty(id);
    };

    const onEnter = (event: PointerEvent) => {
      if (event.pointerType !== "touch") {
        hovered = true;
        exhibition.requestRender();
      }
    };
    const onLeave = () => {
      hovered = false;
      exhibition.requestRender();
    };
    stageEl.addEventListener("pointerenter", onEnter);
    stageEl.addEventListener("pointerleave", onLeave);

    if (backBtnEl) {
      backBtnEl.addEventListener("pointerenter", onTvBtnEnter);
      backBtnEl.addEventListener("pointerleave", onTvBtnLeave);
      backBtnEl.addEventListener("pointerdown", onTvBtnDown);
      backBtnEl.addEventListener("pointerup", onTvBtnUp);
      backBtnEl.addEventListener("pointercancel", onTvBtnUp);
    }

    if (mediaEl instanceof HTMLImageElement) {
      mediaEl.addEventListener("load", onMediaReady);
    } else if (mediaEl instanceof HTMLVideoElement) {
      mediaEl.addEventListener("loadeddata", onMediaReady);
      mediaEl.addEventListener("play", onVideoStateChange);
      mediaEl.addEventListener("pause", onVideoStateChange);
    }

    return () => {
      stageEl?.removeEventListener("pointerenter", onEnter);
      stageEl?.removeEventListener("pointerleave", onLeave);
      if (backBtnEl) {
        backBtnEl.removeEventListener("pointerenter", onTvBtnEnter);
        backBtnEl.removeEventListener("pointerleave", onTvBtnLeave);
        backBtnEl.removeEventListener("pointerdown", onTvBtnDown);
        backBtnEl.removeEventListener("pointerup", onTvBtnUp);
        backBtnEl.removeEventListener("pointercancel", onTvBtnUp);
      }
      if (mediaEl instanceof HTMLImageElement) {
        mediaEl.removeEventListener("load", onMediaReady);
      } else if (mediaEl instanceof HTMLVideoElement) {
        mediaEl.removeEventListener("loadeddata", onMediaReady);
        mediaEl.removeEventListener("play", onVideoStateChange);
        mediaEl.removeEventListener("pause", onVideoStateChange);
      }
      unregister();
    };
  });
</script>

{#snippet sticker()}
  <p
    class="sticker"
    id="{id}-label"
    style:--sticker-rotate={placement.sticker.rotate}
    style:--sticker-x={placement.sticker.x}
    style:--sticker-y={placement.sticker.y}
  >
    {label}
    {#if barcode}
      <svg
        class="barcode"
        style:--modules={barcode.width}
        viewBox="0 0 {barcode.width} 1"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d={barcode.path} />
      </svg>
    {/if}
  </p>
{/snippet}

<!-- The four sides of a box standing off the back, from its top surface down to the back -->
{#snippet walls()}
  <span class="wall wall-top" aria-hidden="true"></span>
  <span class="wall wall-right" aria-hidden="true"></span>
  <span class="wall wall-bottom" aria-hidden="true"></span>
  <span class="wall wall-left" aria-hidden="true"></span>
{/snippet}

<div
  class="turn-stage"
  class:is-dragging={dragging}
  class:is-television={back === "television"}
  style:--turn-angle="{turns * 180 + dragAngle}deg"
  bind:this={stageEl}
  {@attach tilt({ maxTilt: 4.5 })}
  {@attach swipe({ onDrag, onRelease })}
>
  <!-- The shadow the frame casts on the wall: outside the turning part, so it stays on the wall -->
  <span class="turn-shadow" aria-hidden="true"></span>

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

    <!-- The back of the frame (raw-wood moulding, plywood backing) or of a television (black
         plastic panel), with the shadows of what stands off it; the wooden back carries the name
         on a sticker -->
    <div
      class="turn-face back"
      class:is-hidden={!flipped}
      inert={!flipped}
      style:--plywood-offset={back === "wood" ? placement.board.offset : undefined}
      style:--plywood-tint={back === "wood" ? placement.board.tint : undefined}
    >
      {#if back === "television"}
        <span class="housing-shadow" aria-hidden="true"></span>
      {:else}
        <span class="hanger-shadow" aria-hidden="true"></span>
        {@render sticker()}
      {/if}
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

    <!-- What really stands off the back, in 3D beside the faces (a face flattens its children):
         the metal hanger, or the television's raised housing (with its rating label and, after
         the back's turn button in Tab order, the Play / Pause button). Edge-on, their side walls
         stick out past the frame -->
    <div class="relief" class:is-hidden={!flipped} inert={!flipped}>
      {#if back === "television"}
        <div class="box tv-housing">
          {@render walls()}
          <span class="tv-vents" aria-hidden="true"></span>
          <span class="tv-mount" aria-hidden="true"></span>
          <span class="tv-ports" aria-hidden="true"></span>
          {@render sticker()}
          {#if backAction}
            <div class="back-action">{@render backAction()}</div>
          {/if}
        </div>
      {:else}
        <span class="box hanger" aria-hidden="true">{@render walls()}</span>
      {/if}
    </div>

    <!-- Frame depth: a Y-axis turn only ever shows the left and right sides -->
    <span class="edge edge-left" aria-hidden="true"></span>
    <span class="edge edge-right" aria-hidden="true"></span>
  </div>
</div>

<style>
  /* Typed, so they can be transitioned and fed to sin() / cos() for the lift and the shadow */
  @property --turn-angle {
    syntax: "<angle>";
    inherits: true;
    initial-value: 0deg;
  }

  @property --hover-angle {
    syntax: "<angle>";
    inherits: true;
    initial-value: 0deg;
  }

  .turn-stage {
    /* Fixed wood colours: the back of a frame looks the same in dark mode, only dimmer */
    --wood: #c9a477;
    --wood-shade: #a98257;
    --plywood: #dcc09a;
    --sticker: #f7f3ea;
    --sticker-ink: #24201b;
    /* Plywood grain: pre-baked seamless WebP tile (each back shows a random cut of it) */
    --plywood-texture: url("$lib/assets/textures/plywood.webp");
    /* Colour of the edges' back half (where they meet the back) */
    --edge-back: var(--wood-shade);
    /* A frame is a few centimetres deep */
    --frame-depth: clamp(6px, 3cqi, 16px);
    /* Width of the back's outer rim (border of the back face; the relief layer sits inside it) */
    --back-rim: calc(var(--frame-width, 6px) * 2.6);
    /* Turning, the frame comes off the wall: 0 at rest (and flat against it), 1 edge-on */
    --angle: calc(var(--turn-angle) + var(--hover-angle));
    --lift: max(sin(var(--angle)), -1 * sin(var(--angle)));
    --facing: max(cos(var(--angle)), -1 * cos(var(--angle)));
    --lift-height: clamp(8px, 3cqi, 24px);
    /* The sides don't carry the wall shadow (it would turn with them, see .turn-shadow); only a
       hairline contact shadow along the moulding */
    --frame-shadow: 0 1px 1px color-mix(in srgb, var(--frame-cast) 35%, transparent);

    position: relative;
    perspective: 1600px;
    /* Horizontal one-finger pans turn the frame, vertical ones scroll the page */
    touch-action: pan-y pinch-zoom;
    transition:
      --turn-angle 0.7s cubic-bezier(0.2, 0.7, 0.2, 1),
      --hover-angle 0.35s ease;
  }

  .turn-stage.is-dragging {
    transition-duration: 80ms, 0.35s;
  }

  /* A filled, soft radial-gradient shadow (an outer box-shadow leaves a hole mid-turn, and
     animating filter: blur() triggers per-frame repaints). Animated only by opacity, translate,
     and scale on the compositor */
  .turn-shadow {
    position: absolute;
    inset: -24px -16px;
    pointer-events: none;
    background:
      radial-gradient(
        ellipse 48% 48% at 50% 50%,
        color-mix(in srgb, var(--frame-cast) 94%, transparent) 0%,
        color-mix(in srgb, var(--frame-cast) 68%, transparent) 48%,
        color-mix(in srgb, var(--frame-cast) 24%, transparent) 76%,
        transparent 100%
      ),
      radial-gradient(
        ellipse 50% 50% at 50% 50%,
        color-mix(in srgb, var(--frame-cast) 36%, transparent) 0%,
        color-mix(in srgb, var(--frame-cast) 12%, transparent) 68%,
        transparent 100%
      );
    opacity: calc(1 - var(--lift) * 0.28);
    translate: 0 calc(6px + var(--lift) * 16px);
    scale: calc(max(var(--facing), 0.08) * (1 + var(--lift) * 0.1)) calc(1 + var(--lift) * 0.08);
    will-change: transform, opacity;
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
    transform: translateZ(calc(var(--lift) * var(--lift-height))) rotateY(var(--angle));
    transform-style: preserve-3d;
  }

  /* A slight turn on hover hints that the frame can be turned over (and lifts it a touch) */
  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    .turn-stage:not(.is-dragging):hover {
      --hover-angle: 7deg;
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
    /* The moulding's raw back rim stands proud of the recessed plywood: wider than the moulding
       on the front, lit from above (lighter top rail, shaded bottom one), and it shades the
       plywood along its top and left rails, with a dark seam where the two meet */
    border: var(--back-rim) solid var(--wood);
    border-top-color: color-mix(in srgb, var(--wood) 84%, white);
    border-left-color: color-mix(in srgb, var(--wood) 94%, white);
    border-right-color: color-mix(in srgb, var(--wood) 92%, black);
    border-bottom-color: var(--wood-shade);
    background:
      var(--plywood-texture) var(--plywood-offset, 0 0) / 1200px 400px,
      color-mix(in srgb, var(--plywood), var(--plywood-tint, transparent 0%));
    box-shadow:
      inset 0 0 0 1px rgb(60 40 20 / 0.4),
      inset 0 clamp(4px, 1.4cqi, 8px) clamp(5px, 1.8cqi, 11px) rgb(50 32 16 / 0.48),
      inset clamp(3px, 1cqi, 6px) 0 clamp(4px, 1.3cqi, 8px) -1px rgb(50 32 16 / 0.28),
      inset 0 -1px 0 1px rgb(255 240 210 / 0.18),
      inset 0 0 1.5rem rgb(60 40 20 / 0.12),
      var(--frame-shadow);
    transform: rotateY(180deg) translateZ(calc(var(--frame-depth) / 2));
  }

  /* The relief layer: the back's plane (inside its rim), turned and pushed back like the back
     face, but keeping its children in 3D. No opacity, filter or overflow here (flattening) */
  .relief {
    position: absolute;
    inset: var(--back-rim);
    pointer-events: none;
    transform-style: preserve-3d;
    transform: rotateY(180deg) translateZ(calc(var(--frame-depth) / 2));
  }

  /* A box standing off the back: its top surface is pushed out by --depth, the walls run from its
     edges back down to the back. The top surface (and what is on it) hides when the frame shows
     its front; the walls are solid from both sides and simply hidden behind the frame */
  .box {
    position: absolute;
    transform-style: preserve-3d;
    transform: translateZ(var(--depth));
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
  }

  .box > :not(.wall) {
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
  }

  .wall {
    position: absolute;
    pointer-events: none;
  }

  .wall-top {
    inset: 0 0 auto;
    height: var(--depth);
    transform-origin: top;
    transform: rotateX(-90deg);
    background: var(--wall-top);
  }

  .wall-bottom {
    inset: auto 0 0;
    height: var(--depth);
    transform-origin: bottom;
    transform: rotateX(90deg);
    background: var(--wall-bottom);
  }

  .wall-left {
    inset: 0 auto 0 0;
    width: var(--depth);
    transform-origin: left;
    transform: rotateY(90deg);
    background: var(--wall-left);
  }

  .wall-right {
    inset: 0 0 0 auto;
    width: var(--depth);
    transform-origin: right;
    transform: rotateY(-90deg);
    background: var(--wall-right);
  }

  /* Sawtooth hanger near the top edge: a metal strip standing a few millimetres off the plywood,
     with a nail at each end; its shadow is painted on the back */
  .hanger,
  .hanger-shadow {
    position: absolute;
    top: 7%;
    left: 50%;
    width: clamp(1.75rem, 15cqi, 3.25rem);
    height: clamp(6px, 2cqi, 10px);
    translate: -50% 0;
    border-radius: 1px;
  }

  .hanger {
    --depth: clamp(3px, 1.1cqi, 7px);
    --nail: clamp(5px, 1.8cqi, 9px);
    --wall-top: #c4c0b8;
    --wall-bottom: #57534c;
    --wall-left: #9d9991;
    --wall-right: #6f6b64;
    background:
      radial-gradient(circle closest-side, #d9d6cf 30%, #6d6961 60%, transparent 75%) left center /
        var(--nail) var(--nail) no-repeat,
      radial-gradient(circle closest-side, #d9d6cf 30%, #6d6961 60%, transparent 75%) right center /
        var(--nail) var(--nail) no-repeat,
      linear-gradient(rgb(255 255 255 / 0.35), transparent 45%, rgb(0 0 0 / 0.25)),
      repeating-linear-gradient(90deg, #77736c 0 2px, #a29e96 2px 4px);
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.45),
      inset 0 -1px 0 rgb(0 0 0 / 0.35);
  }

  /* Its footprint on the plywood: only the shadow shows (the strip covers the rest) */
  .hanger-shadow {
    box-shadow:
      1px 3px 2px rgb(40 26 12 / 0.5),
      2px 6px 8px -1px rgb(40 26 12 / 0.4);
  }

  .sticker {
    max-width: 100%;
    padding: clamp(0.4rem, 2.6cqi, 0.8rem) clamp(0.7rem, 4.5cqi, 1.3rem);
    rotate: var(--sticker-rotate, -2deg);
    translate: var(--sticker-x, 0) var(--sticker-y, 0);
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

  /* Films: the back of a flat-screen television. Fixed colours: black plastic in both themes */
  .turn-stage.is-television {
    --tv-rim: #19191b;
    --tv-shell: #2a2a2d;
    --tv-shell-hi: #36363a;
    --tv-shell-lo: #1f1f21;
    --tv-hole: #060607;
    --tv-label: #e4e3de;
    --tv-label-ink: #1d1d1f;
    /* Matte plastic: pre-baked seamless WebP tile */
    --tv-texture: url("$lib/assets/textures/tv.webp");
    --edge-back: var(--tv-rim);
  }

  /* As on the wooden backs: the casing's outer rim stands proud of the back panel, wider than
     the moulding on the front and lit from above (per-side shades), and it shades the panel along
     its top and left edges, with a dark seam where the two meet */
  .turn-stage.is-television {
    --back-rim: calc(var(--frame-width, 6px) * 1.7);
  }

  .is-television .turn-face.back {
    border: var(--back-rim) solid var(--tv-rim);
    border-top-color: #2c2c30;
    border-left-color: #222225;
    border-right-color: #141416;
    border-bottom-color: #0d0d0f;
    background:
      var(--tv-texture) 0 0 / 160px 160px,
      linear-gradient(var(--tv-shell-hi), var(--tv-shell) 45%, var(--tv-shell-lo));
    box-shadow:
      inset 0 0 0 1px rgb(0 0 0 / 0.6),
      inset 0 clamp(3px, 1cqi, 7px) clamp(4px, 1.4cqi, 10px) rgb(0 0 0 / 0.55),
      inset clamp(2px, 0.8cqi, 5px) 0 clamp(3px, 1.1cqi, 8px) -1px rgb(0 0 0 / 0.38),
      inset 0 -1px 0 1px rgb(255 255 255 / 0.05),
      var(--frame-shadow);
  }

  /* The raised rear housing, a box standing a centimetre or so off the panel, lit from above
     (bevelled top edges, lighter top wall); its shadow is painted on the panel */
  .tv-housing,
  .housing-shadow {
    position: absolute;
    inset: 14% 15% 12%;
    border-radius: 3px;
  }

  .tv-housing {
    --depth: clamp(6px, 2.2cqi, 14px);
    --wall-top: #3b3b40;
    --wall-bottom: #121214;
    --wall-left: #2a2a2e;
    --wall-right: #1b1b1e;
    background:
      var(--tv-texture) 0 0 / 160px 160px,
      linear-gradient(var(--tv-shell-hi), var(--tv-shell) 60%);
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.14),
      inset 1px 0 0 rgb(255 255 255 / 0.05),
      inset -1px 0 0 rgb(0 0 0 / 0.3),
      inset 0 -1px 0 rgb(0 0 0 / 0.5);
  }

  .housing-shadow {
    box-shadow:
      1px 3px 3px rgb(0 0 0 / 0.45),
      3px 10px 18px -6px rgb(0 0 0 / 0.6);
  }

  /* Two rows of ventilation slots along the top */
  .tv-vents {
    --slots: repeating-linear-gradient(
      90deg,
      var(--tv-hole) 0 clamp(2px, 0.45cqi, 4px),
      transparent 0 clamp(5px, 1.25cqi, 10px)
    );
    /* The lit lower lip of each slot, 1px beneath it: the slots read as cut into the plastic */
    --lips: repeating-linear-gradient(
      90deg,
      rgb(255 255 255 / 0.1) 0 clamp(2px, 0.45cqi, 4px),
      transparent 0 clamp(5px, 1.25cqi, 10px)
    );
    position: absolute;
    inset: 9% 12% auto;
    height: 13%;
    background:
      var(--slots) left 0 top 0 / 100% 36% no-repeat,
      var(--slots) left 0 bottom 0 / 100% 36% no-repeat,
      var(--lips) left 0 top 1px / 100% 36% no-repeat,
      var(--lips) left 0 bottom -1px / 100% 36% no-repeat;
  }

  /* Wall mount (VESA): four threaded holes */
  .tv-mount {
    --hole-size: clamp(8px, 2.2cqi, 18px);
    --hole: radial-gradient(
      circle closest-side,
      var(--tv-hole) 50%,
      #44444a 58% 82%,
      transparent 90%
    );
    position: absolute;
    left: 50%;
    top: 46%;
    width: 30%;
    height: 30%;
    translate: -50% -50%;
    background:
      var(--hole) left top / var(--hole-size) var(--hole-size) no-repeat,
      var(--hole) right top / var(--hole-size) var(--hole-size) no-repeat,
      var(--hole) left bottom / var(--hole-size) var(--hole-size) no-repeat,
      var(--hole) right bottom / var(--hole-size) var(--hole-size) no-repeat;
  }

  /* Recessed connection panel: a row of HDMI-like sockets and a round power socket */
  .tv-ports {
    position: absolute;
    right: 6%;
    bottom: 11%;
    width: 24%;
    height: 11%;
    border-radius: 2px;
    background:
      linear-gradient(var(--tv-hole) 0 0) 10% 50% / 17% 36% no-repeat,
      linear-gradient(var(--tv-hole) 0 0) 34% 50% / 17% 36% no-repeat,
      linear-gradient(var(--tv-hole) 0 0) 58% 50% / 17% 36% no-repeat,
      radial-gradient(circle closest-side, var(--tv-hole) 70%, transparent 85%) 88% 50% / 12% 56%
        no-repeat,
      #1c1c1e;
    box-shadow:
      inset 0 1px 3px rgb(0 0 0 / 0.7),
      0 1px 0 rgb(255 255 255 / 0.06);
  }

  /* The name on the rating label, with a barcode beneath */
  .is-television .sticker {
    position: absolute;
    display: flex;
    flex-direction: column;
    left: 7%;
    bottom: 5%;
    max-width: 48%;
    padding: clamp(0.3rem, 1.3cqi, 0.6rem) clamp(0.45rem, 1.9cqi, 0.8rem);
    rotate: none;
    translate: none;
    border-radius: 1px;
    background: var(--tv-label);
    color: var(--tv-label-ink);
    font-family: var(--font-mono);
    font-size: clamp(0.625rem, 1.8cqi, 0.875rem);
    font-style: normal;
    font-weight: 700;
    letter-spacing: 0.08em;
    line-height: 1.2;
    text-align: start;
    text-transform: uppercase;
    box-shadow: 0 1px 1px rgb(0 0 0 / 0.45);
  }

  /* Bar width follows the frame (one module ≈ 0.2% of its width); quiet zones are included */
  .barcode {
    display: block;
    width: calc(var(--modules) * clamp(0.75px, 0.2cqi, 1.5px));
    max-width: 100%;
    height: 1.7em;
    margin-top: 0.4em;
    fill: currentColor;
    shape-rendering: crispEdges;
  }

  /* On the housing next to the connection panel (the only thing in the relief that takes pointer
     input; clicks elsewhere fall through to the back's turn button). Its own compositing layer:
     hover, press and label changes then repaint only the control, not a patch of the textured
     housing (which, rotated in 3D, left 1px seams beside it) */
  .back-action {
    position: absolute;
    right: 7%;
    bottom: 26%;
    pointer-events: auto;
    will-change: transform;
  }

  .edge {
    position: absolute;
    inset-block: 0;
    width: var(--frame-depth);
    pointer-events: none;
    background: linear-gradient(90deg, var(--frame-lo), var(--frame-mid) 35%, var(--edge-back));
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
    .turn-stage {
      transition: none;
    }

    .turn-inner {
      transform: none;
    }

    .turn-face,
    .turn-face.back,
    .relief {
      transform: none;
      transition:
        opacity 0.15s ease,
        visibility 0s;
    }

    /* Flat: the boxes lie on the back */
    .relief,
    .box {
      transform: none;
      transform-style: flat;
    }

    .wall {
      display: none;
    }

    .turn-face.is-hidden,
    .relief.is-hidden {
      opacity: 0;
      visibility: hidden;
      transition:
        opacity 0.15s ease,
        visibility 0s linear 0.15s;
    }

    .turn-shadow {
      will-change: auto;
    }

    .edge {
      display: none;
    }
  }

  @media (forced-colors: active) {
    .edge,
    .wall,
    .hanger,
    .hanger-shadow,
    .housing-shadow,
    .tv-vents,
    .tv-mount,
    .tv-ports,
    .turn-shadow {
      display: none;
    }

    .tv-housing {
      background: none;
      box-shadow: none;
    }

    .turn-face.back,
    .is-television .turn-face.back {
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

  /* When the unified Three.js WebGL exhibition canvas is active, disable isolated CSS 3D flips,
     perspective stages, shadows, edges, and relief chrome so Three.js drives all 3D geometry
     with zero WebKit backface artifacts, while keeping semantic DOM hit targets & focus intact */
  :global(.webgl-active) .turn-stage {
    perspective: none;
    transition: none;
  }

  :global(.webgl-active) .turn-inner {
    transform: none;
    transform-style: flat;
  }

  :global(.webgl-active) .turn-face,
  :global(.webgl-active) .turn-face.back,
  :global(.webgl-active) .relief {
    transform: none;
    transform-style: flat;
    backface-visibility: visible;
    -webkit-backface-visibility: visible;
  }

  :global(.webgl-active) .turn-face.is-hidden {
    visibility: hidden;
    pointer-events: none;
  }

  :global(.webgl-active) .relief.is-hidden {
    visibility: hidden;
    pointer-events: none;
  }

  :global(.webgl-active) .turn-shadow,
  :global(.webgl-active) .edge,
  :global(.webgl-active) .wall,
  :global(.webgl-active) .hanger,
  :global(.webgl-active) .hanger-shadow,
  :global(.webgl-active) .housing-shadow,
  :global(.webgl-active) .tv-vents,
  :global(.webgl-active) .tv-mount,
  :global(.webgl-active) .tv-ports {
    display: none;
  }

  :global(.webgl-active) .turn-face.front :global(.artwork-stage) {
    background-color: transparent;
    border-color: transparent;
    box-shadow: none;
  }

  :global(.webgl-active) .turn-face.front :global(.artwork-media) {
    opacity: 0;
  }

  :global(.webgl-active) .turn-face.back,
  :global(.webgl-active) .is-television .turn-face.back {
    background: transparent;
    border-color: transparent;
    box-shadow: none;
  }

  :global(.webgl-active) .sticker {
    opacity: 0;
  }

  :global(.webgl-active) .tv-housing {
    background: transparent;
    box-shadow: none;
  }
</style>
