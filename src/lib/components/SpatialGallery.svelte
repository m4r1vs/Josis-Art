<script lang="ts">
  import { onMount } from "svelte";
  import paperTextureUrl from "$lib/assets/textures/paper.webp";
  import plywoodTextureUrl from "$lib/assets/textures/plywood.webp";
  import tvTextureUrl from "$lib/assets/textures/tv.webp";
  import wallDarkUrl from "$lib/assets/textures/wall-dark.webp";
  import wallLightUrl from "$lib/assets/textures/wall-light.webp";
  import { GalleryRoomController } from "$lib/gallery/room-controller";
  import type {
    CardConfig,
    GalleryItem,
    LayoutMeasurement,
    PageRect,
    SceneSnapshot
  } from "$lib/gallery/types";
  import { m } from "$lib/paraglide/messages.js";

  interface Props {
    card: CardConfig;
    heroPainting: GalleryItem;
    paintings: GalleryItem[];
    prints: GalleryItem[];
    films: GalleryItem[];
    paintingRatio?: string;
    printRatio?: string;
    heroWindowRatio: string;
    onContextLost?: () => void;
  }

  let {
    card,
    heroPainting,
    paintings,
    prints,
    films,
    paintingRatio,
    printRatio,
    heroWindowRatio,
    onContextLost
  }: Props = $props();

  let canvasEl = $state<HTMLCanvasElement>();
  let landingEl = $state<HTMLElement>();
  let cardSlotEl = $state<HTMLElement>();
  let heroFrameSlotEl = $state<HTMLElement>();
  const itemSlotEls: Record<string, HTMLElement | undefined> = {};

  let controller: GalleryRoomController | undefined;
  let snapshot = $state<SceneSnapshot>({
    cardFlipped: false,
    flippedIds: {},
    playingFilmIds: {}
  });

  function registerSlot(node: HTMLElement, id: string) {
    itemSlotEls[id] = node;
    return {
      destroy() {
        delete itemSlotEls[id];
      }
    };
  }

  function toPageRect(el: HTMLElement | undefined, vw: number, scrollY: number): PageRect | null {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    return {
      pageX: r.left + r.width * 0.5 - vw * 0.5,
      pageY: r.top + r.height * 0.5 + scrollY,
      width: r.width,
      height: r.height
    };
  }

  function measureLayout(): LayoutMeasurement {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scrollY = window.scrollY;

    const cardRect = toPageRect(cardSlotEl, vw, scrollY);
    const items: Record<string, PageRect> = {};

    const allItems = [heroPainting, ...paintings, ...prints, ...films];
    for (const item of allItems) {
      const rect = toPageRect(itemSlotEls[item.id], vw, scrollY);
      if (rect) items[item.id] = rect;
    }

    const heroRect = toPageRect(heroFrameSlotEl, vw, scrollY);
    const heroFrameCenterPageY = heroRect ? heroRect.pageY : vh * 1.5;

    return {
      card: cardRect,
      items,
      heroFrameCenterPageY,
      viewportWidth: vw,
      viewportHeight: vh
    };
  }

  onMount(() => {
    if (!canvasEl) return;

    const allItems = [heroPainting, ...paintings, ...prints, ...films];
    controller = new GalleryRoomController({
      canvas: canvasEl,
      card,
      items: allItems,
      playLabel: m["video.play"](),
      pauseLabel: m["video.pause"](),
      wallLightUrl,
      wallDarkUrl,
      paperTextureUrl,
      plywoodTextureUrl,
      tvTextureUrl,
      measureLayout,
      onStateChange: (next) => {
        snapshot = next;
      },
      onContextLost: () => {
        onContextLost?.();
      }
    });

    const ro = new ResizeObserver(() => {
      controller?.updateCameraAndLayout();
    });
    if (landingEl) ro.observe(landingEl);

    return () => {
      ro.disconnect();
      controller?.dispose();
      controller = undefined;
    };
  });
</script>

<!-- Full-viewport Three.js WebGL canvas rendering the wall, business card, and all 3D frames -->
<canvas bind:this={canvasEl} class="webgl-canvas" aria-hidden="true"></canvas>

<!-- Exact master layout skeleton: provides native scroll, responsive geometry, #work target,
     and accessible keyboard/link proxies synced 1:1 with the Three.js scene -->
<div class="landing" bind:this={landingEl}>
  <main>
    <h1 class="visually-hidden">{card.name}</h1>

    <div class="hero" id="contact">
      <div class="hero-view">
        <div class="card-throw">
          <div class="card-slot" bind:this={cardSlotEl}>
            <button
              type="button"
              class="sr-flip-btn"
              aria-label={snapshot.cardFlipped
                ? m["card.show_front_label"]()
                : m["card.show_back_label"]()}
              onclick={() => controller?.flipCard(1)}
            ></button>

            <!-- Real interactive contact links positioned over the flipped 3D card back -->
            <div
              class="card-back-proxy"
              class:is-active={snapshot.cardFlipped}
              inert={!snapshot.cardFlipped}
            >
              <dl class="proxy-contact">
                <div>
                  <dt class="visually-hidden">{card.emailLabel}</dt>
                  <dd>
                    <a href="mailto:{card.email}">{card.email}</a>
                  </dd>
                </div>
                <div>
                  <dt class="visually-hidden">{card.instagramLabel}</dt>
                  <dd>
                    <a
                      href="https://www.instagram.com/{card.instagramHandle}/"
                      target="_blank"
                      rel="noopener noreferrer">@{card.instagramHandle}</a
                    >
                  </dd>
                </div>
                <div>
                  <dt class="visually-hidden">{card.paypalLabel}</dt>
                  <dd>
                    <a
                      href="https://www.paypal.me/{card.paypalHandle}"
                      target="_blank"
                      rel="noopener noreferrer">paypal.me/{card.paypalHandle}</a
                    >
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>

      <div class="hero-frame-view" id="work" style:--hero-window-ratio={heroWindowRatio}>
        <div class="hero-frame" style:--frame-ratio={paintingRatio}>
          <figure
            class="frame-slot"
            bind:this={heroFrameSlotEl}
            use:registerSlot={heroPainting.id}
            aria-label={heroPainting.alt}
          >
            <div
              class="frame-stage-slot"
              style:--slot-ratio={heroPainting.frameRatio ?? heroPainting.aspectRatio}
            >
              <div class="frame-window-slot"></div>
            </div>
            <button
              type="button"
              class="sr-flip-btn"
              aria-label={snapshot.flippedIds[heroPainting.id]
                ? `${m["frame.turn_back"]()} (${heroPainting.title})`
                : `${m["frame.turn_over"]()} (${heroPainting.alt})`}
              onclick={() => controller?.flipItem(heroPainting.id, 1)}
            ></button>
          </figure>
        </div>
      </div>
    </div>

    <div class="gallery">
      <section aria-labelledby="pictures-heading">
        <h2 id="pictures-heading" class="visually-hidden">{m["work.pictures_heading"]()}</h2>

        <div class="paintings" style:--frame-ratio={paintingRatio}>
          {#each paintings as artwork (artwork.id)}
            <figure class="frame-slot" use:registerSlot={artwork.id} aria-label={artwork.alt}>
              <div
                class="frame-stage-slot"
                style:--slot-ratio={artwork.frameRatio ?? artwork.aspectRatio}
              >
                <div class="frame-window-slot"></div>
              </div>
              <button
                type="button"
                class="sr-flip-btn"
                aria-label={snapshot.flippedIds[artwork.id]
                  ? `${m["frame.turn_back"]()} (${artwork.title})`
                  : `${m["frame.turn_over"]()} (${artwork.alt})`}
                onclick={() => controller?.flipItem(artwork.id, 1)}
              ></button>
            </figure>
          {/each}
        </div>

        <div class="prints" style:--frame-ratio={printRatio}>
          {#each prints as artwork (artwork.id)}
            <figure class="frame-slot" use:registerSlot={artwork.id} aria-label={artwork.alt}>
              <div
                class="frame-stage-slot"
                style:--slot-ratio={artwork.frameRatio ?? artwork.aspectRatio}
              >
                <div class="frame-window-slot"></div>
              </div>
              <button
                type="button"
                class="sr-flip-btn"
                aria-label={snapshot.flippedIds[artwork.id]
                  ? `${m["frame.turn_back"]()} (${artwork.title})`
                  : `${m["frame.turn_over"]()} (${artwork.alt})`}
                onclick={() => controller?.flipItem(artwork.id, 1)}
              ></button>
            </figure>
          {/each}
        </div>
      </section>

      <section aria-labelledby="films-heading">
        <h2 id="films-heading" class="visually-hidden">{m["work.films_heading"]()}</h2>

        <div class="films">
          {#each films as film (film.id)}
            <figure class="frame-slot is-film" use:registerSlot={film.id} aria-label={film.alt}>
              <div class="frame-stage-slot" style:--slot-ratio={film.aspectRatio}>
                <div class="frame-window-slot"></div>
              </div>
              <button
                type="button"
                class="sr-flip-btn"
                aria-label={snapshot.flippedIds[film.id]
                  ? `${m["frame.turn_back"]()} (${film.title})`
                  : `${m["frame.turn_over"]()} (${film.alt})`}
                onclick={() => controller?.flipItem(film.id, 1)}
              ></button>
              <button
                type="button"
                class="sr-flip-btn"
                aria-label={`${
                  snapshot.playingFilmIds[film.id] ? m["video.pause"]() : m["video.play"]()
                }: ${film.title}`}
                onclick={() => controller?.toggleFilmPlayback(film.id)}
              ></button>
            </figure>
          {/each}
        </div>
      </section>
    </div>
  </main>
</div>

<style>
  .webgl-canvas {
    position: fixed;
    inset: 0;
    z-index: 0;
    width: 100vw;
    height: 100vh;
    display: block;
    pointer-events: none;
  }

  .landing {
    --card-reserved: 5rem;
    --gallery-pad: clamp(1.25rem, 4vw, 3rem);
    --gap-row: clamp(4rem, 9vw, 7rem);
    --gap-col: clamp(2rem, 6vw, 5rem);

    position: relative;
    z-index: 1;
    overflow-x: clip;
    display: flow-root;
    /* Let vertical pans scroll and horizontal touch swipes reach Three.js */
    touch-action: pan-y pinch-zoom;
  }

  .hero-view,
  .hero-frame-view {
    display: grid;
    place-items: center;
  }

  .hero-view {
    position: sticky;
    top: 0;
    z-index: 2;
    height: 100vh;
    height: 100svh;
    padding: var(--space-md) clamp(1rem, 4vw, 2rem);
    pointer-events: none;
  }

  .card-throw {
    display: flex;
    justify-content: center;
    width: 100%;
  }

  .card-slot {
    position: relative;
    container-type: inline-size;
    width: min(100%, 16rem, max(14rem, calc((100svh - var(--card-reserved)) * 55 / 85)));
    aspect-ratio: 55 / 85;
  }

  /* Invisible native links overlaid directly on the flipped 3D card back */
  .card-back-proxy {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    padding: clamp(1.25rem, 9cqi, 2.25rem);
    opacity: 0;
    pointer-events: none;
  }

  .card-back-proxy.is-active {
    pointer-events: none;
  }

  .card-back-proxy.is-active a {
    pointer-events: auto;
  }

  .proxy-contact {
    display: grid;
    gap: clamp(0.5rem, 3cqi, 1rem);
  }

  .proxy-contact dd {
    font-size: clamp(1rem, 4.6cqi, 1.25rem);
    line-height: 1.35;
    padding-top: 0.9rem;
  }

  .proxy-contact a {
    display: inline-block;
    color: transparent;
    cursor: pointer;
  }

  .proxy-contact a:focus-visible {
    opacity: 1;
    color: var(--text-color);
    background: var(--bg-color);
    outline: 2px solid var(--accent-color);
    outline-offset: 3px;
  }

  .hero-frame-view {
    --fit-screen: max(14rem, calc((100svh - var(--card-reserved)) * 0.7));
    --content: calc(min(var(--max-width-gallery), 100%) - 2 * var(--gallery-pad));
    --hero-w: min(var(--content), 26rem, var(--fit-screen));
    --hero-b: clamp(4px, var(--hero-w) * 0.016, 9px);
    --hero-m: clamp(14px, var(--hero-w) * 0.07, 40px);
    --hero-h: calc(
      2 * var(--hero-b) + 2.15 * var(--hero-m) +
        (var(--hero-w) - 2 * var(--hero-b) - 2 * var(--hero-m)) / var(--hero-window-ratio)
    );
    max-width: var(--max-width-gallery);
    margin-inline: auto;
    padding: calc(50svh - var(--hero-h) / 2) var(--gallery-pad) var(--gap-row);
  }

  .hero-frame {
    width: min(100%, 26rem, var(--fit-screen));
  }

  @media (min-width: 640px) {
    .hero-frame-view {
      --hero-w: min((var(--content) - var(--gap-col)) / 2, var(--fit-screen));
    }

    .hero-frame {
      width: min((100% - var(--gap-col)) / 2, var(--fit-screen));
    }
  }

  .gallery {
    max-width: var(--max-width-gallery);
    margin: 0 auto;
    padding: 0 var(--gallery-pad);
  }

  section {
    margin-bottom: clamp(4.5rem, 11vw, 8rem);
  }

  .paintings,
  .prints {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: flex-start;
    gap: var(--gap-row) var(--gap-col);
  }

  .paintings {
    margin-bottom: var(--gap-row);
  }

  .prints {
    --gap-col: clamp(2rem, 4.5vw, 3.5rem);
    --frame-mat: clamp(16px, 9.5cqi, 44px);
  }

  .paintings > .frame-slot,
  .prints > .frame-slot {
    flex: 0 1 100%;
    max-width: 26rem;
  }

  .films {
    --frame-mat: 0px;
    display: grid;
    gap: var(--gap-row);
    max-width: 820px;
    margin: 0 auto;
  }

  /* Exact frame sizing proxy matching GalleryFigure.svelte */
  .frame-slot {
    --frame-width: clamp(4px, 1.6cqi, 9px);
    --mat-width: var(--frame-mat, clamp(14px, 7cqi, 40px));
    position: relative;
    container-type: inline-size;
    width: 100%;
    margin: 0;
  }

  .frame-stage-slot {
    width: 100%;
    padding: var(--mat-width) var(--mat-width) calc(var(--mat-width) * 1.15);
    border: var(--frame-width) solid transparent;
  }

  .frame-window-slot {
    width: 100%;
    aspect-ratio: var(--frame-ratio, var(--slot-ratio, 1));
  }

  .is-film .frame-window-slot {
    aspect-ratio: var(--slot-ratio, 16 / 9);
  }

  /* Keyboard-only flip trigger (mouse/touch hits go directly to Three.js Raycaster) */
  .sr-flip-btn {
    position: absolute;
    inset: 0;
    border: 0;
    background: transparent;
    pointer-events: none;
    opacity: 0;
  }

  .sr-flip-btn:focus-visible {
    opacity: 1;
    outline: 2px solid var(--accent-color);
    outline-offset: 4px;
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  @media (min-width: 640px) {
    .paintings > .frame-slot,
    .prints > .frame-slot {
      flex-basis: calc((100% - var(--gap-col)) / 2);
      max-width: none;
    }
  }

  @media (min-width: 1000px) {
    .prints > .frame-slot {
      flex-basis: calc((100% - 2 * var(--gap-col)) / 3);
    }
  }
</style>
