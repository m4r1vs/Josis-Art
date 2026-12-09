<script lang="ts">
  import { onMount, tick } from "svelte";
  import { GalleryRoomController } from "$lib/gallery/room-controller";
  import type { GalleryItem, GallerySnapshot } from "$lib/gallery/types";
  import { m } from "$lib/paraglide/messages.js";
  import BusinessCard from "./BusinessCard.svelte";

  interface Props {
    items: GalleryItem[];
    onContextLost: () => void;
  }

  let { items, onContextLost }: Props = $props();

  const name = m["site.name"]();
  const email = m["site.email"]();
  const instagramHandle = m["site.instagram_handle"]();
  const paypalHandle = m["site.paypal_handle"]();

  let canvas = $state<HTMLCanvasElement>();
  let controller: GalleryRoomController | null = null;
  let cardOpen = $state(false);
  let closeCardBtn = $state<HTMLButtonElement>();
  let openCardBtn = $state<HTMLButtonElement>();

  let snapshot = $state<GallerySnapshot>({
    focusedIndex: 0,
    activeBay: 0,
    flippedIds: {},
    focusedFilm: null
  });

  const pictures = $derived(items.filter((item) => item.kind !== "film"));
  const films = $derived(items.filter((item) => item.kind === "film"));
  const bays = [0, 1, 2] as const;

  onMount(() => {
    if (!canvas) return;
    controller = new GalleryRoomController(canvas, items, {
      onSnapshot: (next) => {
        snapshot = next;
      },
      onContextLost
    });

    return () => {
      controller?.dispose();
      controller = null;
    };
  });

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && cardOpen) {
      event.preventDefault();
      closeCard();
      return;
    }
    if (cardOpen) return;

    if (event.key === "ArrowRight") {
      event.preventDefault();
      controller?.stepWork(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      controller?.stepWork(-1);
    }
  }

  async function openCard() {
    cardOpen = true;
    await tick();
    closeCardBtn?.focus();
  }

  async function closeCard() {
    cardOpen = false;
    await tick();
    openCardBtn?.focus();
  }

  function focusWorkById(id: string) {
    const idx = items.findIndex((item) => item.id === id);
    if (idx >= 0) controller?.focusIndex(idx);
  }

  function flipWorkById(id: string) {
    const idx = items.findIndex((item) => item.id === id);
    if (idx >= 0) {
      controller?.focusIndex(idx);
      controller?.toggleFlip(idx);
    }
  }
</script>

<svelte:window onkeydown={onKeyDown} />

<div class="spatial-room" id="work">
  <canvas bind:this={canvas} class="gallery-canvas" aria-label={m["gallery.canvas_label"]()}
  ></canvas>

  <main class="overlay-main">
    <h1 class="visually-hidden">{name}</h1>

    <!-- Semantic landmarks & screen-reader / keyboard exhibition index -->
    <div class="visually-hidden" aria-label={m["gallery.artwork_index"]()}>
      <section aria-labelledby="pictures-heading">
        <h2 id="pictures-heading">{m["work.pictures_heading"]()}</h2>
        <ul>
          {#each pictures as item (item.id)}
            <li>
              <p>{item.title}: {item.alt}</p>
              <button type="button" onclick={() => focusWorkById(item.id)}>
                {m["gallery.focus_artwork"]({ title: item.title })}
              </button>
              <button type="button" onclick={() => flipWorkById(item.id)}>
                {m["gallery.flip_artwork"]({ title: item.title })}
              </button>
            </li>
          {/each}
        </ul>
      </section>

      <section aria-labelledby="films-heading">
        <h2 id="films-heading">{m["work.films_heading"]()}</h2>
        <ul>
          {#each films as item (item.id)}
            <li>
              <p>{item.title}: {item.alt}</p>
              <button type="button" onclick={() => focusWorkById(item.id)}>
                {m["gallery.focus_artwork"]({ title: item.title })}
              </button>
              <button type="button" onclick={() => flipWorkById(item.id)}>
                {m["gallery.flip_artwork"]({ title: item.title })}
              </button>
              <button
                type="button"
                onclick={() => {
                  const idx = items.findIndex((entry) => entry.id === item.id);
                  if (idx >= 0) {
                    controller?.focusIndex(idx);
                    controller?.toggleFilmPlayback(idx);
                  }
                }}
              >
                {m["gallery.play_film"]({
                  action:
                    snapshot.focusedFilm?.itemId === item.id && snapshot.focusedFilm.isPlaying
                      ? m["video.pause"]()
                      : m["video.play"](),
                  title: item.title
                })}
              </button>
            </li>
          {/each}
        </ul>
      </section>
    </div>

    <!-- Quiet inline uppercase PLAY / PAUSE control directly beneath the focused film frame -->
    {#if snapshot.focusedFilm && snapshot.focusedFilm.visible}
      <div
        class="film-control-anchor"
        style:left="{snapshot.focusedFilm.x}px"
        style:top="{snapshot.focusedFilm.y}px"
      >
        <button
          type="button"
          class="film-play-btn"
          aria-pressed={snapshot.focusedFilm.isPlaying}
          aria-label={m["gallery.play_film"]({
            action: snapshot.focusedFilm.isPlaying ? m["video.pause"]() : m["video.play"](),
            title: snapshot.focusedFilm.title
          })}
          onclick={() => controller?.toggleFilmPlayback()}
        >
          {snapshot.focusedFilm.isPlaying ? m["video.pause"]() : m["video.play"]()}
        </button>
      </div>
    {/if}
  </main>

  <!-- Whisper-quiet gallery floor strip with artist card trigger, bay indicators & contact links -->
  <footer class="floor-strip" id="contact">
    <div class="floor-inner">
      <button
        bind:this={openCardBtn}
        type="button"
        class="artist-trigger"
        aria-label={m["gallery.open_card"]({ name })}
        aria-haspopup="dialog"
        aria-expanded={cardOpen}
        onclick={openCard}
      >
        {name}
      </button>

      <div class="bay-indicators" role="group" aria-label={m["gallery.bay_indicators"]()}>
        {#each bays as bay (bay)}
          <button
            type="button"
            class="bay-dot"
            class:is-active={snapshot.activeBay === bay}
            aria-current={snapshot.activeBay === bay ? "true" : undefined}
            aria-label={m["gallery.bay_label"]({ number: String(bay + 1) })}
            onclick={() => controller?.focusBay(bay)}
          ></button>
        {/each}
      </div>

      <nav class="contact-links" aria-label={m["gallery.contact_links"]()}>
        <a href="mailto:{email}">{m["card.email_label"]()}</a>
        <a
          href="https://www.instagram.com/{instagramHandle}/"
          target="_blank"
          rel="noopener noreferrer">@{instagramHandle}</a
        >
        <a href="https://www.paypal.me/{paypalHandle}" target="_blank" rel="noopener noreferrer"
          >paypal.me/{paypalHandle}</a
        >
      </nav>
    </div>
  </footer>

  <!-- Interactive 3D Business Card overlay -->
  {#if cardOpen}
    <div class="card-modal" role="dialog" aria-modal="true" aria-label={name}>
      <button
        type="button"
        class="card-backdrop"
        aria-label={m["gallery.close_card"]()}
        onclick={closeCard}
      ></button>

      <div class="card-dialog-inner">
        <button
          bind:this={closeCardBtn}
          type="button"
          class="card-close"
          aria-label={m["gallery.close_card"]()}
          onclick={closeCard}
        >
          <span aria-hidden="true">×</span>
        </button>

        <div class="card-dialog-stage">
          <BusinessCard />
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  .spatial-room {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100vh;
    height: 100dvh;
    overflow: hidden;
    user-select: none;
    background-color: var(--bg-color);
  }

  .gallery-canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    touch-action: none;
    cursor: grab;
  }

  .gallery-canvas:active {
    cursor: grabbing;
  }

  .overlay-main {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 10;
  }

  .film-control-anchor {
    position: fixed;
    transform: translate(-50%, 0);
    pointer-events: auto;
    z-index: 15;
  }

  .film-play-btn {
    padding: 0.45rem 0.9rem;
    border: 0;
    background: transparent;
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    letter-spacing: 0.28em;
    text-transform: uppercase;
    color: var(--text-color);
    opacity: 0.78;
    cursor: pointer;
    transition:
      opacity 0.18s ease,
      color 0.18s ease;
  }

  .film-play-btn:hover {
    opacity: 1;
    color: var(--accent-color);
  }

  .film-play-btn:focus-visible {
    opacity: 1;
    outline: 2px solid var(--accent-color);
    outline-offset: 4px;
  }

  /* Whisper-quiet gallery floor strip matching the Stitch white-cube design */
  .floor-strip {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 20;
    background-color: color-mix(in srgb, var(--surface-color) 92%, transparent);
    border-top: 1px solid var(--border-color);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
  }

  .floor-inner {
    max-width: 1440px;
    margin: 0 auto;
    min-height: 3.75rem;
    padding: 0.65rem clamp(1rem, 4vw, 3.5rem);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem 1.5rem;
  }

  .artist-trigger {
    border: 0;
    background: transparent;
    padding: 0.25rem 0;
    font-family: var(--font-serif);
    font-size: 0.875rem;
    letter-spacing: 0.02em;
    color: var(--text-color);
    opacity: 0.88;
    cursor: pointer;
    text-align: left;
    transition:
      opacity 0.18s ease,
      color 0.18s ease;
  }

  .artist-trigger:hover {
    opacity: 1;
    color: var(--accent-color);
  }

  .artist-trigger:focus-visible {
    outline: 2px solid var(--accent-color);
    outline-offset: 4px;
  }

  .bay-indicators {
    display: flex;
    align-items: center;
    gap: 0.55rem;
  }

  .bay-dot {
    position: relative;
    width: 0.4375rem;
    height: 0.4375rem;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background-color: var(--text-color);
    opacity: 0.22;
    cursor: pointer;
    transition:
      opacity 0.2s ease,
      transform 0.2s ease;
  }

  /* Generous invisible tap target without altering the minimalist dot size */
  .bay-dot::after {
    content: "";
    position: absolute;
    inset: -0.625rem;
  }

  .bay-dot.is-active {
    opacity: 0.84;
    transform: scale(1.1);
  }

  .bay-dot:hover {
    opacity: 0.65;
  }

  .bay-dot:focus-visible {
    opacity: 1;
    outline: 2px solid var(--accent-color);
    outline-offset: 4px;
  }

  .contact-links {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0.35rem 1.25rem;
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    letter-spacing: 0.02em;
    color: var(--muted-color);
  }

  .contact-links a {
    color: inherit;
    text-decoration: none;
    padding: 0.2rem 0;
    transition: color 0.18s ease;
  }

  .contact-links a:hover {
    color: var(--text-color);
  }

  .contact-links a:focus-visible {
    color: var(--text-color);
    outline: 2px solid var(--accent-color);
    outline-offset: 3px;
  }

  /* Interactive 3D Business Card Modal */
  .card-modal {
    position: fixed;
    inset: 0;
    z-index: 40;
    display: grid;
    place-items: center;
    padding: 1.5rem;
  }

  .card-backdrop {
    position: absolute;
    inset: 0;
    border: 0;
    background-color: color-mix(in srgb, var(--bg-color) 78%, transparent);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    cursor: pointer;
  }

  .card-dialog-inner {
    position: relative;
    z-index: 1;
    width: 100%;
    max-width: 24rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1rem;
  }

  .card-close {
    align-self: flex-end;
    width: 2.25rem;
    height: 2.25rem;
    border: 1px solid var(--border-color);
    background-color: var(--surface-color);
    color: var(--text-color);
    font-family: var(--font-mono);
    font-size: 1.125rem;
    line-height: 1;
    cursor: pointer;
    display: grid;
    place-items: center;
    transition:
      border-color 0.18s ease,
      color 0.18s ease;
  }

  .card-close:hover {
    border-color: var(--accent-color);
    color: var(--accent-color);
  }

  .card-close:focus-visible {
    outline: 2px solid var(--accent-color);
    outline-offset: 3px;
  }

  .card-dialog-stage {
    width: 100%;
    display: flex;
    justify-content: center;
    --card-reserved: 9rem;
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  @media (max-width: 720px) {
    .floor-inner {
      flex-direction: column;
      align-items: center;
      gap: 0.45rem;
      padding: 0.65rem 1rem calc(0.65rem + env(safe-area-inset-bottom, 0px));
    }

    .artist-trigger {
      font-size: 0.8125rem;
      text-align: center;
    }

    .contact-links {
      justify-content: center;
      gap: 0.25rem 0.9rem;
      font-size: 0.625rem;
    }
  }
</style>
