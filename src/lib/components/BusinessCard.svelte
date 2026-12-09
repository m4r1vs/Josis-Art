<script lang="ts">
  import { onMount, tick } from "svelte";
  import cardImage from "$lib/assets/card/card-image.png?w=320;512;650&enhanced";
  import cardImageLqip from "$lib/assets/card/card-image.png?w=24&format=webp&quality=40&blur=0.6&inline";
  import { cardIntro } from "$lib/card-intro";
  import { clickGuard } from "$lib/click-guard";
  import { m } from "$lib/paraglide/messages.js";
  import { placeholderImage } from "$lib/placeholder";
  import { swipe } from "$lib/swipe";
  import { motion, requestOrientationPermission, tilt } from "$lib/tilt.svelte";
  import { getExhibitionContext } from "$lib/webgl/exhibition-context.svelte";
  import Button from "./Button.svelte";

  const exhibition = getExhibitionContext();

  const name = m["site.name"]();
  const email = m["site.email"]();
  const instagramHandle = m["site.instagram_handle"]();
  const paypalHandle = m["site.paypal_handle"]();

  // Accumulating half-turns: a swipe always turns the card the way the finger moves.
  // The visible face is the parity (turns may be negative after left swipes). Starts at 0:
  // the artwork faces the visitor, the contact side is one turn away
  let turns = $state(0);
  let dragAngle = $state(0);
  let dragging = $state(false);
  const flipped = $derived(((turns % 2) + 2) % 2 === 1);

  let stageEl = $state<HTMLElement>();
  let backEl = $state<HTMLElement>();
  let inner = $state<HTMLElement>();
  let frontButton = $state<HTMLButtonElement>();
  let emailLink = $state<HTMLAnchorElement>();

  /** Turns the card; focus follows to the newly visible face if it was on the card */
  async function flip(direction: 1 | -1 = 1) {
    const focusWasOnCard = inner?.contains(document.activeElement) ?? false;
    turns += direction;
    exhibition?.requestRender();
    if (!focusWasOnCard) return;
    // The target face is still `inert` until the DOM update, so focusing it earlier silently fails
    await tick();
    // To the back: land on the contact details, so screen readers announce them right away
    (flipped ? emailLink : frontButton)?.focus({ preventScroll: true });
  }

  async function enableMotion() {
    // Invoked synchronously inside the click handler (iOS user-gesture requirement)
    await requestOrientationPermission();
    exhibition?.markBackDirty("card");
    // The button disappears once answered, so hand focus to the contact details
    await tick();
    emailLink?.focus({ preventScroll: true });
  }

  // Each face is covered by a transparent flip button. Its click is ignored when it ends a
  // touch-tilt drag, a double-click or a text selection (swipes suppress their click in swipe.ts)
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

  const cardPlaceholderStyle = `background-image: ${placeholderImage(cardImageLqip, cardImage.img.w, cardImage.img.h)}`;

  onMount(() => {
    if (!exhibition || !stageEl || !backEl) return;
    const unregister = exhibition.registerCard({
      stageEl,
      backEl,
      getImgEl: () => stageEl?.querySelector<HTMLImageElement>("img.card-art") ?? null,
      getTurns: () => turns,
      getDragAngle: () => dragAngle,
      isDragging: () => dragging,
      isFlipped: () => flipped
    });

    const img = stageEl.querySelector<HTMLImageElement>("img.card-art");
    const onImgLoad = () => exhibition.markMediaDirty("card");
    img?.addEventListener("load", onImgLoad);

    return () => {
      img?.removeEventListener("load", onImgLoad);
      unregister();
    };
  });
</script>

<div
  class="card-stage"
  class:is-dragging={dragging}
  style:--flip-angle="{turns * 180 + dragAngle}deg"
  bind:this={stageEl}
  {@attach tilt()}
  {@attach swipe({ onDrag, onRelease })}
  {@attach cardIntro()}
>
  <div class="card-shadow" aria-hidden="true"></div>

  <div class="card-tilt">
    <div class="card-inner" bind:this={inner}>
      <div class="face front" class:is-hidden={flipped} inert={flipped}>
        <enhanced:img
          src={cardImage}
          alt={m["card.artwork_alt"]()}
          class="card-art"
          sizes="256px"
          style={cardPlaceholderStyle}
          loading="eager"
          fetchpriority="high"
          decoding="async"
          draggable="false"
        />
        <button
          type="button"
          class="flip-hit"
          aria-label={m["card.show_back_label"]()}
          bind:this={frontButton}
          onpointerdown={guard.onpointerdown}
          onpointercancel={guard.onpointercancel}
          onclick={onFlipClick}
        ></button>
      </div>

      <div class="face back" class:is-hidden={!flipped} inert={!flipped} bind:this={backEl}>
        <p class="name">{name}</p>

        <dl class="contact">
          <div>
            <dt>{m["card.email_label"]()}</dt>
            <dd><a href="mailto:{email}" bind:this={emailLink}>{email}</a></dd>
          </div>
          <div>
            <dt>{m["card.instagram_label"]()}</dt>
            <dd>
              <a
                href="https://www.instagram.com/{instagramHandle}/"
                target="_blank"
                rel="noopener noreferrer"
                >@{instagramHandle}<span aria-hidden="true">&nbsp;↗</span></a
              >
            </dd>
          </div>
          <div>
            <dt>{m["card.paypal_label"]()}</dt>
            <dd>
              <a
                href="https://www.paypal.me/{paypalHandle}"
                target="_blank"
                rel="noopener noreferrer"
                >paypal.me/<wbr />{paypalHandle}<span aria-hidden="true">&nbsp;↗</span></a
              >
            </dd>
          </div>
        </dl>

        {#if motion.permission === "prompt"}
          <div class="actions">
            <Button secondary onclick={enableMotion}>{m["card.enable_motion"]()}</Button>
          </div>
        {/if}

        <!-- Last in DOM order, so Tab reaches the contact links first -->
        <button
          type="button"
          class="flip-hit"
          aria-label={m["card.show_front_label"]()}
          onpointerdown={guard.onpointerdown}
          onpointercancel={guard.onpointercancel}
          onclick={onFlipClick}
        ></button>
      </div>

      <!-- Card thickness: four outward-facing edge strips around the two faces -->
      <span class="edge edge-left" aria-hidden="true"></span>
      <span class="edge edge-right" aria-hidden="true"></span>
      <span class="edge edge-top" aria-hidden="true"></span>
      <span class="edge edge-bottom" aria-hidden="true"></span>
    </div>
  </div>
</div>

<style>
  /* Typed, so they can be transitioned / animated (flip, swipe-follow and intro) */
  @property --flip-angle {
    syntax: "<angle>";
    inherits: true;
    initial-value: 0deg;
  }

  @property --hint-angle {
    syntax: "<angle>";
    inherits: true;
    initial-value: 0deg;
  }

  /* At most 16rem, so it stays a small object next to the framed paintings (and the 650px source
     stays sharp on 2× screens); on short screens sized against the viewport so the card fits one
     screen (above a 14rem floor). The page sets --card-reserved to the height taken up by its
     padding, gaps and footer */
  .card-stage {
    --card-shadow-color: rgb(52 40 28 / 0.22);
    /* ≈ 0.4 mm at business-card scale (0.73% of the width), slightly exaggerated */
    --card-depth: clamp(2px, 0.8cqi, 4px);
    --card-angle: calc(var(--flip-angle) + var(--hint-angle));

    /* Fixed paper / ink colours for the back: a real card stays paper-coloured in dark mode */
    --paper: #f5f1e8;
    --ink: #1f1c18;
    --ink-muted: #5c564b;
    --paper-accent: #8a4330;
    --paper-line: #ddd5c6;
    --edge: #e2dacb;
    --edge-lit: #ece6da;
    --edge-shade: #cfc6b5;
    --paper-texture: url("$lib/assets/textures/paper.webp");

    position: relative;
    container-type: inline-size;
    perspective: 1200px;
    width: min(100%, 16rem, max(14rem, calc((100svh - var(--card-reserved, 6.5rem)) * 55 / 85)));
    /* Horizontal one-finger pans drive the swipe (and the touch tilt); vertical pans scroll the
       page (they arrive as pointercancel) and pinch-zoom must keep working */
    touch-action: pan-y pinch-zoom;
    translate: 0 var(--intro-y, 0px);
    rotate: var(--intro-roll, 0deg);
    transition: --flip-angle 0.7s cubic-bezier(0.2, 0.7, 0.2, 1);
  }

  /* Follow the finger closely while swiping, but ease if a swipe starts mid-flip */
  .card-stage.is-dragging {
    transition-duration: 80ms;
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme="light"])) .card-stage {
      --card-shadow-color: rgb(0 0 0 / 0.5);
      --paper: #e6e0d3;
      --edge: #cec6b6;
      --edge-lit: #d9d2c4;
      --edge-shade: #b9b09f;
    }
  }

  :global(:root[data-theme="dark"]) .card-stage {
    --card-shadow-color: rgb(0 0 0 / 0.5);
    --paper: #e6e0d3;
    --edge: #cec6b6;
    --edge-lit: #d9d2c4;
    --edge-shade: #b9b09f;
  }

  /* A filled, soft radial-gradient shadow (an outer box-shadow leaves a pale hole mid-flip, and
     CSS filter: blur() forces repaints). It does not flip; it narrows with the card's projection
     (|cos| of the angle) and moves with the tilt, via compositor-only transform and opacity */
  .card-shadow {
    position: absolute;
    inset: calc(6% - 1.75rem) calc(4% - 1.75rem);
    background:
      radial-gradient(
        ellipse 48% 48% at 50% 50%,
        color-mix(in srgb, var(--card-shadow-color) 96%, transparent) 0%,
        color-mix(in srgb, var(--card-shadow-color) 72%, transparent) 44%,
        color-mix(in srgb, var(--card-shadow-color) 26%, transparent) 72%,
        transparent 100%
      ),
      radial-gradient(
        ellipse 50% 50% at 50% 50%,
        color-mix(in srgb, var(--card-shadow-color) 34%, transparent) 0%,
        color-mix(in srgb, var(--card-shadow-color) 12%, transparent) 66%,
        transparent 100%
      );
    opacity: var(--intro-shadow, 1);
    transform: translate(
        calc(var(--tilt-nx, 0) * -0.75rem),
        calc(1.5rem + var(--tilt-ny, 0) * -0.5rem)
      )
      scaleX(max(cos(var(--card-angle)), calc(-1 * cos(var(--card-angle)))));
    will-change: transform, opacity;
    pointer-events: none;
  }

  /* 3D layering: no opacity < 1, filter or non-visible overflow on .card-tilt / .card-inner,
     any of which silently flattens preserve-3d */
  .card-tilt {
    transform: rotateX(var(--tilt-x, 0deg)) rotateY(var(--tilt-y, 0deg));
    transform-style: preserve-3d;
    will-change: transform;
  }

  .card-inner {
    position: relative;
    display: grid;
    aspect-ratio: 55 / 85;
    transform: rotateY(var(--card-angle));
    transform-style: preserve-3d;
  }

  /* Faces sit half the card depth in front of / behind the centre plane, stacked via grid so
     the back's content sets the height if it ever outgrows the aspect ratio */
  .face {
    grid-area: 1 / 1;
    position: relative;
    overflow: clip;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
    transform: translateZ(calc(var(--card-depth) / 2));
  }

  /* Safari doesn't hide composited descendants of a back-facing face, so hide them too */
  .face > *,
  .card-art,
  .face::after {
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
  }

  /* Besides `inert`, so clicks never reach the face turned away */
  .face.is-hidden {
    pointer-events: none;
  }

  /* Transparent button covering a face: click / tap / Enter flips the card */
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
    outline-offset: -6px;
  }

  /* Front: the artwork, full bleed. The gradient matches the painting while it loads */
  .face.front {
    background: linear-gradient(#b5739e 0 63%, #c4862c 63%);
  }

  .card-art {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    background-position: center;
    background-size: cover;
    background-repeat: no-repeat;
    user-select: none;
    -webkit-user-drag: none;
    -webkit-touch-callout: none;
  }

  /* White ring on a dark halo stays visible on any part of the painting */
  .front .flip-hit:focus-visible {
    outline-color: #fff;
    outline-offset: -8px;
    box-shadow: inset 0 0 0 6px rgb(0 0 0 / 0.45);
  }

  /* Back: name + contact on paper; theme tokens are swapped for fixed paper colours */
  .face.back {
    --bg-color: var(--paper);
    --text-color: var(--ink);
    --muted-color: var(--ink-muted);
    --border-color: var(--paper-line);
    --accent-color: var(--paper-accent);
    --surface-color: var(--edge-lit);

    display: flex;
    flex-direction: column;
    gap: var(--space-md);
    padding: clamp(1.25rem, 9cqi, 2.25rem);
    color: var(--text-color);
    color-scheme: light;
    background:
      var(--paper-texture) 0 0 / 220px 220px,
      var(--paper);
    border: 1px solid var(--border-color);
    transform: rotateY(180deg) translateZ(calc(var(--card-depth) / 2));
  }

  /* Soft sheen drifting with the tilt (x mirrored: the back face is rotated), under the text */
  .face.back::after {
    content: "";
    position: absolute;
    inset: -50%;
    z-index: -1;
    background: radial-gradient(
      circle at 50% 50%,
      rgb(255 255 255 / 0.22) 0%,
      rgb(255 255 255 / 0) 40%
    );
    transform: translate(calc(var(--tilt-nx, 0) * -18%), calc(var(--tilt-ny, 0) * 18%));
    pointer-events: none;
  }

  .name {
    font-size: clamp(1.375rem, 9.5cqi, 2.25rem);
    line-height: 1.1;
    letter-spacing: -0.01em;
    text-wrap: balance;
  }

  .contact {
    display: grid;
    gap: clamp(0.5rem, 3cqi, 1rem);
    margin-top: auto;
  }

  dt {
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--muted-color);
  }

  dd {
    font-size: clamp(1rem, 4.6cqi, 1.25rem);
    line-height: 1.35;
  }

  /* Links and the actions row sit above the face's flip button */
  dd a {
    position: relative;
    z-index: 2;
    color: var(--text-color);
    text-decoration: underline;
    text-decoration-color: var(--border-color);
    text-underline-offset: 4px;
    overflow-wrap: anywhere;
    transition:
      color 0.18s ease,
      text-decoration-color 0.18s ease;
  }

  dd a:hover {
    color: var(--accent-color);
    text-decoration-color: currentColor;
  }

  dd a:focus-visible {
    outline: 2px solid var(--accent-color);
    outline-offset: 3px;
  }

  .actions {
    position: relative;
    z-index: 2;
    display: flex;
    justify-content: flex-end;
  }

  /* Thickness: outward-facing strips, so at most one face and two edges ever face the viewer */
  .edge {
    position: absolute;
    pointer-events: none;
    background: var(--edge);
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
  }

  .edge-left,
  .edge-right {
    inset-block: 0;
    width: var(--card-depth);
  }

  .edge-top,
  .edge-bottom {
    inset-inline: 0;
    height: var(--card-depth);
  }

  .edge-left {
    left: calc(var(--card-depth) / -2);
    transform: rotateY(-90deg);
  }

  .edge-right {
    right: calc(var(--card-depth) / -2);
    transform: rotateY(90deg);
  }

  .edge-top {
    top: calc(var(--card-depth) / -2);
    transform: rotateX(90deg);
    background: var(--edge-lit);
  }

  .edge-bottom {
    bottom: calc(var(--card-depth) / -2);
    transform: rotateX(-90deg);
    background: var(--edge-shade);
  }

  /* No rotation: the faces crossfade instead of flipping */
  @media (prefers-reduced-motion: reduce) {
    .card-stage {
      transition: none;
    }

    .card-inner {
      transform: none;
    }

    .face,
    .face.back {
      transform: none;
      transition:
        opacity 0.15s ease,
        visibility 0s;
    }

    .face.is-hidden {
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
    .card-shadow,
    .face.back::after,
    .edge {
      display: none;
    }

    .face {
      border: 1px solid CanvasText;
    }

    .face.back {
      background-image: none;
    }

    .flip-hit:focus-visible,
    .front .flip-hit:focus-visible {
      outline-color: Highlight;
      box-shadow: none;
    }
  }

  /* When the unified Three.js WebGL exhibition canvas is active, disable isolated CSS 3D flips,
     perspective stage, shadow, and edge strips so Three.js drives all 3D geometry while semantic
     DOM links (`mailto:`, Instagram, PayPal) and focus rings stay interactive and aligned */
  :global(.webgl-active) .card-stage {
    perspective: none;
    translate: none;
    rotate: none;
    transition: none;
  }

  :global(.webgl-active) .card-tilt,
  :global(.webgl-active) .card-inner {
    transform: none;
    transform-style: flat;
    will-change: auto;
  }

  :global(.webgl-active) .card-shadow,
  :global(.webgl-active) .edge,
  :global(.webgl-active) .face.back::after {
    display: none;
  }

  :global(.webgl-active) .face,
  :global(.webgl-active) .face.back {
    transform: none;
    backface-visibility: visible;
    -webkit-backface-visibility: visible;
    background: transparent;
    border-color: transparent;
  }

  :global(.webgl-active) .face.is-hidden {
    visibility: hidden;
    pointer-events: none;
  }

  :global(.webgl-active) .card-art {
    opacity: 0;
  }

  :global(.webgl-active) .face.back .name,
  :global(.webgl-active) .face.back dt {
    color: transparent;
  }

  :global(.webgl-active) .face.back dd a {
    color: transparent;
    text-decoration-color: transparent;
  }

  :global(.webgl-active) .face.back dd a:hover {
    text-decoration-color: var(--paper-accent);
  }
</style>
