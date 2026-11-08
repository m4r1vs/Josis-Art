<script lang="ts">
  import { tick } from "svelte";
  import { m } from "$lib/paraglide/messages.js";
  import { motion, requestOrientationPermission, tilt } from "$lib/tilt.svelte";
  import Button from "./Button.svelte";

  const email = m["site.email"]();
  const instagramHandle = m["site.instagram_handle"]();

  let flipped = $state(false);
  let frontButton = $state<HTMLButtonElement | HTMLAnchorElement>();
  let backButton = $state<HTMLButtonElement | HTMLAnchorElement>();

  let faces = $state<HTMLElement>();

  /** Flips the card; focus follows to the newly visible face if it was on the card */
  async function flip() {
    const focusWasOnCard = faces?.contains(document.activeElement) ?? false;
    flipped = !flipped;
    if (!focusWasOnCard) return;
    // The target face is still `inert` until the DOM update, so focusing it earlier silently fails
    await tick();
    (flipped ? backButton : frontButton)?.focus({ preventScroll: true });
  }

  async function enableMotion() {
    // Invoked synchronously inside the click handler (iOS user-gesture requirement)
    await requestOrientationPermission();
    // The button disappears once answered, so hand focus to the remaining control
    await tick();
    backButton?.focus({ preventScroll: true });
  }

  // A click on empty card area also flips, unless it was a touch-tilt drag, a double-click or
  // the end of a text selection. Keyboard users have the dedicated flip buttons.
  let pointerDown: { x: number; y: number } | undefined;

  function onCardPointerDown(event: PointerEvent) {
    pointerDown = { x: event.clientX, y: event.clientY };
  }

  function onCardClick(event: MouseEvent) {
    if (event.detail > 1) return;
    if ((event.target as Element).closest("a, button")) return;
    if (pointerDown && Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y) > 8)
      return;
    const selection = getSelection();
    if (selection && !selection.isCollapsed) return;
    flip();
  }
</script>

<div class="card-stage" {@attach tilt()}>
  <div class="card-shadow" aria-hidden="true"></div>

  <div class="card-tilt">
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div
      class="card-inner"
      class:is-flipped={flipped}
      bind:this={faces}
      onpointerdown={onCardPointerDown}
      onclick={onCardClick}
    >
      <div class="face front" class:is-hidden={flipped} inert={flipped}>
        <div class="identity">
          <h1 class="name">{m["site.name"]()}</h1>
          <hr />
          <p class="discipline">{m["card.discipline"]()}</p>
        </div>

        <div class="actions">
          <Button
            secondary
            aria-label={m["card.show_back_label"]()}
            onclick={flip}
            bind:ref={frontButton}
          >
            {m["card.show_back"]()} <span aria-hidden="true">↻</span>
          </Button>
        </div>
      </div>

      <div class="face back" class:is-hidden={!flipped} inert={!flipped}>
        <div class="contact">
          <p class="back-name">{m["site.name"]()}</p>

          <dl>
            <div>
              <dt>{m["card.email_label"]()}</dt>
              <dd><a href="mailto:{email}">{email}</a></dd>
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
          </dl>
        </div>

        <div class="actions">
          {#if motion.permission === "prompt"}
            <Button secondary onclick={enableMotion}>{m["card.enable_motion"]()}</Button>
          {/if}
          <Button
            secondary
            aria-label={m["card.show_front_label"]()}
            onclick={flip}
            bind:ref={backButton}
          >
            {m["card.show_front"]()} <span aria-hidden="true">↺</span>
          </Button>
        </div>
      </div>
    </div>
  </div>
</div>

<style>
  /* Sized against the viewport so the page never scrolls; the page sets --card-reserved to the
     height taken up by its padding, gaps and footer */
  .card-stage {
    --card-shadow-color: rgb(52 40 28 / 0.2);

    position: relative;
    container-type: inline-size;
    perspective: 1200px;
    width: min(100%, 36rem, calc((100svh - var(--card-reserved, 6rem)) * 85 / 55));
    /* One-finger pans drive the touch tilt; pinch-zoom must keep working */
    touch-action: pinch-zoom;
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme="light"])) .card-stage {
      --card-shadow-color: rgb(0 0 0 / 0.45);
    }
  }

  :global(:root[data-theme="dark"]) .card-stage {
    --card-shadow-color: rgb(0 0 0 / 0.45);
  }

  /* Separate element so it does not flip; moved only via transform (no repaint per frame) */
  .card-shadow {
    position: absolute;
    inset: 6% 4%;
    box-shadow: 0 1.25rem 2.5rem -0.75rem var(--card-shadow-color);
    transform: translate(
      calc(var(--tilt-nx, 0) * -0.75rem),
      calc(0.25rem + var(--tilt-ny, 0) * -0.5rem)
    );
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
    display: grid;
    aspect-ratio: 85 / 55;
    transform-style: preserve-3d;
    transition: transform 0.7s cubic-bezier(0.2, 0.7, 0.2, 1);
  }

  .card-inner.is-flipped {
    transform: rotateY(180deg);
  }

  /* Grid-stacked faces: the taller face sets the card height, so text never spills out */
  .face {
    --sheen-direction: 1;

    grid-area: 1 / 1;
    position: relative;
    overflow: clip;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: var(--space-md);
    padding: clamp(1rem, 6.5cqi, 2.75rem);
    background-color: var(--bg-color);
    border: 1px solid var(--border-color);
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
    /* Slight z-offset keeps Safari from z-fighting the two coplanar faces */
    transform: translateZ(0.5px);
  }

  .face.back {
    --sheen-direction: -1;

    transform: rotateY(180deg) translateZ(0.5px);
  }

  /* Besides `inert`, so Safari never routes clicks to links on the face turned away */
  .face.is-hidden {
    pointer-events: none;
  }

  /* Soft sheen that drifts with the tilt (mirrored on the back face, whose x axis is flipped) */
  .face::after {
    content: "";
    position: absolute;
    inset: -50%;
    background: radial-gradient(
      circle at 50% 50%,
      rgb(255 255 255 / 0.22) 0%,
      rgb(255 255 255 / 0) 40%
    );
    transform: translate(
      calc(var(--tilt-nx, 0) * var(--sheen-direction) * 18%),
      calc(var(--tilt-ny, 0) * 18%)
    );
    pointer-events: none;
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme="light"])) .face::after {
      opacity: 0.25;
    }
  }

  :global(:root[data-theme="dark"]) .face::after {
    opacity: 0.25;
  }

  .actions {
    position: relative;
    z-index: 1;
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-sm);
  }

  /* Front */
  .identity {
    position: relative;
    z-index: 1;
  }

  .name {
    font-family: var(--font-serif);
    font-size: clamp(1.5rem, 7.5cqi, 3rem);
    font-weight: 400;
    line-height: 1.08;
    letter-spacing: -0.01em;
    text-wrap: balance;
  }

  hr {
    width: 2.5rem;
    margin-block: clamp(0.75rem, 3.5cqi, 1.5rem);
    border: 0;
    border-top: 1px solid var(--accent-color);
  }

  .discipline {
    font-size: clamp(1rem, 3.4cqi, 1.375rem);
    font-style: italic;
    line-height: 1.3;
    color: var(--muted-color);
  }

  /* Back */
  .contact {
    position: relative;
    z-index: 1;
  }

  .back-name {
    font-size: clamp(1rem, 3.2cqi, 1.3rem);
    line-height: 1.25;
    text-wrap: balance;
    margin-bottom: clamp(0.75rem, 4cqi, 1.75rem);
  }

  dl {
    display: grid;
    gap: clamp(0.5rem, 2.5cqi, 1rem);
  }

  dt {
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--muted-color);
  }

  dd {
    font-size: clamp(1rem, 3.2cqi, 1.25rem);
    line-height: 1.35;
  }

  dd a {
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

  /* Portrait card on narrow, upright screens; short landscape viewports keep it horizontal */
  @media (max-width: 40rem) and (orientation: portrait) {
    .card-stage {
      width: min(100%, 24rem, calc((100svh - var(--card-reserved, 6rem)) * 55 / 85));
    }

    .card-inner {
      aspect-ratio: 55 / 85;
    }

    .name {
      font-size: clamp(1.5rem, 10.5cqi, 2.75rem);
    }

    .discipline {
      font-size: clamp(1rem, 5cqi, 1.375rem);
    }

    .back-name {
      font-size: clamp(1rem, 5cqi, 1.3rem);
    }

    dd {
      font-size: clamp(1rem, 4.6cqi, 1.25rem);
    }
  }

  /* No rotation: the faces crossfade instead of flipping */
  @media (prefers-reduced-motion: reduce) {
    .card-inner,
    .card-inner.is-flipped {
      transform: none;
      transition: none;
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
  }

  @media (forced-colors: active) {
    .card-shadow,
    .face::after {
      display: none;
    }

    .face {
      border-color: CanvasText;
    }

    hr {
      border-top-color: CanvasText;
    }
  }
</style>
