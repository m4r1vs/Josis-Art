<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/state";
  import type { Picture } from "vite-imagetools";
  import { GalleryImage, GalleryVideo } from "$lib/components";
  import BusinessCard from "$lib/components/BusinessCard.svelte";
  import { m } from "$lib/paraglide/messages.js";
  import { baseLocale, getLocale, locales, type Locale } from "$lib/paraglide/runtime";
  import { scrollThrow } from "$lib/scroll-throw";
  import { localizedUrl, ogLocales } from "$lib/seo";
  import { createExhibitionContext } from "$lib/webgl/exhibition-context.svelte";
  import paintingGlass from "$lib/assets/work/painting-glass.jpg?w=400;600;800;1200&enhanced";
  import paintingGlassLqip from "$lib/assets/work/painting-glass.jpg?w=24&format=webp&quality=40&blur=0.6&inline";
  import paintingYellow from "$lib/assets/work/painting-yellow.jpg?w=400;600;800;1200&enhanced";
  import paintingYellowLqip from "$lib/assets/work/painting-yellow.jpg?w=24&format=webp&quality=40&blur=0.6&inline";
  import paintingSpoon from "$lib/assets/work/painting-spoon.jpg?w=400;600;800;1200&enhanced";
  import paintingSpoonLqip from "$lib/assets/work/painting-spoon.jpg?w=24&format=webp&quality=40&blur=0.6&inline";
  import printLettering from "$lib/assets/work/print-lettering.jpg?w=400;600;800;1200&enhanced";
  import printLetteringLqip from "$lib/assets/work/print-lettering.jpg?w=24&format=webp&quality=40&blur=0.6&inline";
  import printEye from "$lib/assets/work/print-eye.jpg?w=400;600;800;1200&enhanced";
  import printEyeLqip from "$lib/assets/work/print-eye.jpg?w=24&format=webp&quality=40&blur=0.6&inline";
  import printTable from "$lib/assets/work/print-table.jpg?w=400;600;800;1200&enhanced";
  import printTableLqip from "$lib/assets/work/print-table.jpg?w=24&format=webp&quality=40&blur=0.6&inline";
  import filmHands from "$lib/assets/work/film-hands.mp4";
  import filmHandsMobile from "$lib/assets/work/film-hands-720p.mp4";
  import filmHandsPoster from "$lib/assets/work/film-hands-poster.jpg?w=1280&quality=70&format=webp";
  import filmHandsLqip from "$lib/assets/work/film-hands-poster.jpg?w=32&format=webp&quality=40&blur=0.6&inline";
  import filmKiss from "$lib/assets/work/film-kiss.mp4";
  import filmKissMobile from "$lib/assets/work/film-kiss-720p.mp4";
  import filmKissPoster from "$lib/assets/work/film-kiss-poster.jpg?w=1280&quality=70&format=webp";
  import filmKissLqip from "$lib/assets/work/film-kiss-poster.jpg?w=32&format=webp&quality=40&blur=0.6&inline";
  import filmWhale from "$lib/assets/work/film-whale.mp4";
  import filmWhaleMobile from "$lib/assets/work/film-whale-720p.mp4";
  import filmWhalePoster from "$lib/assets/work/film-whale-poster.jpg?w=1280&quality=70&format=webp";
  import filmWhaleLqip from "$lib/assets/work/film-whale-poster.jpg?w=32&format=webp&quality=40&blur=0.6&inline";

  type Artwork = { src: Picture; placeholder: string; alt: string; title?: string };
  type Film = {
    src: string;
    mobileSrc: string;
    poster: string;
    placeholder: string;
    label: string;
    title?: string;
  };

  // Titles are artwork names (not translated), shown on a sticker on the back of each frame
  // ("Untitled" otherwise). The first picture hangs beneath the business card
  const heroPainting: Artwork = {
    src: paintingGlass,
    placeholder: paintingGlassLqip,
    alt: m["work.glass_alt"]()
  };

  const paintings: Artwork[] = [
    { src: paintingYellow, placeholder: paintingYellowLqip, alt: m["work.yellow_alt"]() },
    { src: paintingSpoon, placeholder: paintingSpoonLqip, alt: m["work.spoon_alt"]() }
  ];

  const prints: Artwork[] = [
    { src: printLettering, placeholder: printLetteringLqip, alt: m["work.lettering_alt"]() },
    { src: printEye, placeholder: printEyeLqip, alt: m["work.eye_alt"]() },
    { src: printTable, placeholder: printTableLqip, alt: m["work.table_alt"]() }
  ];

  const films: Film[] = [
    {
      src: filmHands,
      mobileSrc: filmHandsMobile,
      poster: filmHandsPoster,
      placeholder: filmHandsLqip,
      label: m["work.hands_label"](),
      title: "Hände"
    },
    {
      src: filmKiss,
      mobileSrc: filmKissMobile,
      poster: filmKissPoster,
      placeholder: filmKissLqip,
      label: m["work.kiss_label"](),
      title: "Kuss"
    },
    {
      src: filmWhale,
      mobileSrc: filmWhaleMobile,
      poster: filmWhalePoster,
      placeholder: filmWhaleLqip,
      label: m["work.whale_label"](),
      title: "Whale"
    }
  ];

  /**
   * Same-size frames within a group: the mat window takes the narrowest artwork's aspect ratio,
   * so wider pieces get a little more mat above and below. Groups whose ratios differ by more
   * than 10% keep frames cut to each piece (a wide mat band would look wrong).
   */
  function frameRatio(artworks: Artwork[]) {
    const ratios = artworks.map(({ src }) => src.img.w / src.img.h);
    const narrowest = Math.min(...ratios);
    return Math.max(...ratios) / narrowest <= 1.1 ? String(narrowest) : undefined;
  }

  // The first picture (beneath the card) hangs as one of the paintings: same frame size
  const paintingRatio = frameRatio([heroPainting, ...paintings]);
  // Aspect ratio of the first picture's mat window (the shared one, or the picture's own), from
  // which the hero works out the frame's height
  const heroWindowRatio = paintingRatio ?? String(heroPainting.src.img.w / heroPainting.src.img.h);

  // Position of each piece on the page, top to bottom: seeds its back's sticker placement
  const paintingSeed = (i: number) => 1 + i;
  const printSeed = (i: number) => 1 + paintings.length + i;
  const filmSeed = (i: number) => 1 + paintings.length + prints.length + i;
  const printRatio = frameRatio(prints);

  // Rendered artwork width inside frame + mat (≈ 83% of the column): paintings (and the hero
  // frame, sized like them) two columns from 640px, prints three from 1000px (two otherwise), one
  // column (max 26rem) on phones. These only pick a candidate: the generated widths come from the
  // `w=` in the `?enhanced` imports (enhanced-img can't see `sizes` through a component prop)
  const untitled = m["work.untitled"]();
  const paintingSizes = "(min-width: 1120px) 392px, (min-width: 640px) 36vw, 80vw";
  const printSizes =
    "(min-width: 1120px) 252px, (min-width: 1000px) 24vw, (min-width: 640px) 36vw, 80vw";

  const locale = getLocale();
  const name = m["site.name"]();
  const description = m["card.meta_description"]({ name });

  const origin = $derived(page.data.origin ?? page.url.origin);
  const urlFor = (target: Locale) => localizedUrl(origin, "/", target);
  const canonical = $derived(urlFor(locale));

  const exhibition = createExhibitionContext();
  let canvasEl = $state<HTMLCanvasElement>();

  function onScrollProgress(progress: number) {
    exhibition.scrollProgress = progress;
    exhibition.requestRender();
  }

  onMount(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const forcedColors = window.matchMedia("(forced-colors: active)");
    let disposed = false;
    let controller: { dispose: () => void } | null = null;
    let loading = false;

    async function syncWebgl() {
      const eligible = !reducedMotion.matches && !forcedColors.matches;
      if (!eligible) {
        controller?.dispose();
        controller = null;
        exhibition.webglActive = false;
        return;
      }

      if (controller || loading || !canvasEl) return;
      loading = true;
      try {
        // Lazy-load Three.js on the client after hydration so SSR & FCP stay fast
        const { mountExhibitionScene } = await import("$lib/webgl/exhibition-scene");
        if (disposed || reducedMotion.matches || forcedColors.matches || !canvasEl) return;
        controller = mountExhibitionScene(canvasEl, exhibition);
      } catch {
        exhibition.webglActive = false;
      } finally {
        loading = false;
      }
    }

    syncWebgl();
    reducedMotion.addEventListener("change", syncWebgl);
    forcedColors.addEventListener("change", syncWebgl);

    return () => {
      disposed = true;
      reducedMotion.removeEventListener("change", syncWebgl);
      forcedColors.removeEventListener("change", syncWebgl);
      controller?.dispose();
      controller = null;
    };
  });
</script>

<svelte:head>
  <title>{name}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={canonical} />
  {#each locales as alternate (alternate)}
    <link rel="alternate" hreflang={alternate} href={urlFor(alternate)} />
  {/each}
  <link rel="alternate" hreflang="x-default" href={urlFor(baseLocale)} />

  <meta property="og:type" content="website" />
  <meta property="og:title" content={name} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content={canonical} />
  <meta property="og:site_name" content={name} />
  <meta property="og:locale" content={ogLocales[locale]} />
  {#each locales.filter((other) => other !== locale) as alternate (alternate)}
    <meta property="og:locale:alternate" content={ogLocales[alternate]} />
  {/each}
</svelte:head>

<div class="landing" class:webgl-active={exhibition.webglActive}>
  <canvas
    class="exhibition-canvas"
    class:is-visible={exhibition.webglActive}
    aria-hidden="true"
    bind:this={canvasEl}
  ></canvas>

  <main>
    <!-- The name is printed on the back, which turns inert whenever the artwork is shown -->
    <h1 class="visually-hidden">{name}</h1>

    <!-- Scrolling throws the card out the way it flew in, while the first picture scrolls up
         beneath it -->
    <div class="hero" id="contact" {@attach scrollThrow({ onProgress: onScrollProgress })}>
      <div class="hero-view">
        <div class="card-throw">
          <BusinessCard />
        </div>
      </div>

      <!-- `/#work` (the old /work URL redirects here) lands with the frame centred on screen -->
      <div class="hero-frame-view" id="work" style:--hero-window-ratio={heroWindowRatio}>
        <div class="hero-frame" style:--frame-ratio={paintingRatio}>
          <GalleryImage
            src={heroPainting.src}
            placeholder={heroPainting.placeholder}
            alt={heroPainting.alt}
            backLabel={heroPainting.title ?? untitled}
            sizes={paintingSizes}
            loading="eager"
            seed={0}
            pictureFrame
          />
        </div>
      </div>
    </div>

    <div class="gallery">
      <section aria-labelledby="pictures-heading">
        <h2 id="pictures-heading" class="visually-hidden">{m["work.pictures_heading"]()}</h2>

        <div class="paintings" style:--frame-ratio={paintingRatio}>
          {#each paintings as artwork, i (artwork.src)}
            <GalleryImage
              src={artwork.src}
              placeholder={artwork.placeholder}
              alt={artwork.alt}
              backLabel={artwork.title ?? untitled}
              sizes={paintingSizes}
              seed={paintingSeed(i)}
              pictureFrame
            />
          {/each}
        </div>

        <div class="prints" style:--frame-ratio={printRatio}>
          {#each prints as artwork, i (artwork.src)}
            <GalleryImage
              src={artwork.src}
              placeholder={artwork.placeholder}
              alt={artwork.alt}
              backLabel={artwork.title ?? untitled}
              sizes={printSizes}
              seed={printSeed(i)}
              pictureFrame
            />
          {/each}
        </div>
      </section>

      <section aria-labelledby="films-heading">
        <h2 id="films-heading" class="visually-hidden">{m["work.films_heading"]()}</h2>

        <div class="films">
          {#each films as film, i (film.src)}
            <GalleryVideo
              src={film.src}
              mobileSrc={film.mobileSrc}
              poster={film.poster}
              placeholder={film.placeholder}
              ariaLabel={film.label}
              backLabel={film.title ?? untitled}
              seed={filmSeed(i)}
              width={1920}
              height={1080}
              pictureFrame
            />
          {/each}
        </div>
      </section>
    </div>
  </main>
</div>

<style>
  .landing {
    /* Block padding of the hero view plus some air; keeps the card within one screen */
    --card-reserved: 5rem;
    --gallery-pad: clamp(1.25rem, 4vw, 3rem);
    /* Gaps of the gallery; the hero frame is sized from the column gap and hangs one row gap
       above the first paintings */
    --gap-row: clamp(4rem, 9vw, 7rem);
    --gap-col: clamp(2rem, 6vw, 5rem);

    /* Tilted / thrown card edges must never cause sideways scrolling (clip, unlike hidden,
       does not create a scroll container, so the sticky hero keeps working) */
    overflow-x: clip;
    position: relative;
    /* Contains the last section's bottom margin, which would otherwise collapse through and leave
       a strip of page below the wall layer */
    display: flow-root;
  }

  /* The landing page's own wall (instead of the layout's `body::before`): it scrolls with the
     page, so every frame stays nailed to its spot, and it can reach past the page edges (clipped
     sideways by `.landing`; overflow above the page is never scrollable), which the zoom below
     needs while it is scaled down. Same texture tokens as the layout's layer */
  :global(body:has(.landing)::before) {
    display: none;
  }

  .landing::before {
    content: "";
    position: absolute;
    z-index: -1;
    top: -100vh;
    top: -100svh;
    right: -25%;
    bottom: 0;
    left: -25%;
    pointer-events: none;
    background-image: var(--wall-texture);
    background-repeat: repeat;
    background-size: 420px 420px;
    opacity: var(--wall-grain-opacity);
    mix-blend-mode: var(--wall-grain-blend);
    /* The first painting's centre (its view spans 100–200svh of the page, plus the 100svh this
       layer reaches above it), so wall and painting zoom about the same point */
    transform-origin: 50% 250vh;
    transform-origin: 50% 250svh;
  }

  /* Hero, static layout (reduced motion): the card fills the first screen, the framed first
     picture follows beneath it in the normal flow */
  .hero-view,
  .hero-frame-view {
    display: grid;
    place-items: center;
  }

  .hero-view {
    min-height: 100vh;
    min-height: 100svh;
    padding: var(--space-md) clamp(1rem, 4vw, 2rem);
  }

  /* The gallery's content box, so the frame can take a painting column's width; one row gap
     beneath it, like between any two rows of the gallery */
  .hero-frame-view {
    --fit-screen: max(14rem, calc((100svh - var(--card-reserved)) * 0.7));
    max-width: var(--max-width-gallery);
    margin-inline: auto;
    padding: var(--space-md) var(--gallery-pad) var(--gap-row);
  }

  /* Full width: the card is an inline-size container (no intrinsic width), so a shrink-to-fit
     wrapper would collapse it */
  .card-throw {
    display: flex;
    justify-content: center;
    width: 100%;
  }

  /* Exactly as large as the paintings that follow (one column, same frame ratio; clearly larger
     than the card), unless that would not fit one screen */
  .hero-frame {
    width: min(100%, 26rem, var(--fit-screen));
  }

  @media (min-width: 640px) {
    .hero-frame {
      width: min((100% - var(--gap-col)) / 2, var(--fit-screen));
    }
  }

  /* Fixed full-viewport WebGL exhibition canvas behind interactive semantic DOM hit targets */
  .exhibition-canvas {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    z-index: 0;
    pointer-events: none;
    opacity: 0;
    visibility: hidden;
  }

  .exhibition-canvas.is-visible {
    opacity: 1;
    visibility: visible;
  }

  .landing main {
    position: relative;
    z-index: 1;
  }

  /* When the Three.js gallery wall shader is active, hide the fallback CSS wall texture & vignette */
  .landing.webgl-active::before {
    display: none;
  }

  :global(body:has(.landing.webgl-active)::after) {
    display: none;
  }

  /* Scrubbed layout: the card's view sticks for one screen of scrolling, during which the card
     is thrown up and off while the shared Three.js camera approaches the gallery wall and the
     framed first picture scrolls up into view beneath it */
  @media (prefers-reduced-motion: no-preference) {
    .hero-view {
      position: sticky;
      top: 0;
      z-index: 1;
      height: 100vh;
      height: 100svh;
      /* The view covers the frame scrolling up beneath it: only the card takes pointer input */
      pointer-events: none;
    }

    .card-throw > :global(*) {
      pointer-events: auto;
    }

    /* Centred on screen once its view reaches the top (the end of the hero, where `/#work`
       lands): half a screen above the frame's centre, but only the row gap beneath it */
    .hero-frame-view {
      --content: calc(min(var(--max-width-gallery), 100%) - 2 * var(--gallery-pad));
      --hero-w: min(var(--content), 26rem, var(--fit-screen));
      --hero-b: clamp(4px, var(--hero-w) * 0.016, 9px);
      --hero-m: clamp(14px, var(--hero-w) * 0.07, 40px);
      --hero-h: calc(
        2 * var(--hero-b) + 2.15 * var(--hero-m) +
          (var(--hero-w) - 2 * var(--hero-b) - 2 * var(--hero-m)) / var(--hero-window-ratio)
      );
      padding-top: calc(50vh - var(--hero-h) / 2);
      padding-top: calc(50svh - var(--hero-h) / 2);
    }

    @media (min-width: 640px) {
      .hero-frame-view {
        --hero-w: min((var(--content) - var(--gap-col)) / 2, var(--fit-screen));
      }
    }

    /* Cross-browser fallback driven by scroll-throw.ts when WebGL is inactive */
    .landing:not(.webgl-active) .card-throw {
      translate: 0 var(--throw-y, 0px);
      rotate: var(--throw-rotate, 0deg);
      scale: var(--throw-scale, 1);
    }

    /* When WebGL is active, keep the DOM card hit target aligned with the Three.js throw */
    .landing.webgl-active .card-throw {
      translate: 0 var(--throw-y, 0px);
      scale: var(--throw-scale, 1);
    }
  }

  .gallery {
    max-width: var(--max-width-gallery);
    margin: 0 auto;
    /* The hero's frame view already leaves a row gap beneath the frame */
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

  /* Prints hang closer together, with the wider mats works on paper usually get */
  .prints {
    --gap-col: clamp(2rem, 4.5vw, 3.5rem);
    --frame-mat: clamp(16px, 9.5cqi, 44px);
  }

  .paintings > :global(*),
  .prints > :global(*) {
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

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  /* Paintings in pairs; prints in pairs with the third centred beneath */
  @media (min-width: 640px) {
    .paintings > :global(*),
    .prints > :global(*) {
      flex-basis: calc((100% - var(--gap-col)) / 2);
      max-width: none;
    }
  }

  @media (min-width: 1000px) {
    .prints > :global(*) {
      flex-basis: calc((100% - 2 * var(--gap-col)) / 3);
    }
  }
</style>
