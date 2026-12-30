<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/state";
  import type { Picture } from "vite-imagetools";
  import { GalleryImage, GalleryVideo } from "$lib/components";
  import BusinessCard from "$lib/components/BusinessCard.svelte";
  import SpatialGallery from "$lib/components/SpatialGallery.svelte";
  import { extractPictureUrl } from "$lib/gallery/textures";
  import type { CardConfig, GalleryItem } from "$lib/gallery/types";
  import { m } from "$lib/paraglide/messages.js";
  import { baseLocale, getLocale, locales, type Locale } from "$lib/paraglide/runtime";
  import { scrollThrow } from "$lib/scroll-throw";
  import { localizedUrl, ogLocales } from "$lib/seo";
  import cardImage from "$lib/assets/card/card-image.png?w=320;512;650&enhanced";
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

  function frameRatio(artworks: Artwork[]) {
    const ratios = artworks.map(({ src }) => src.img.w / src.img.h);
    const narrowest = Math.min(...ratios);
    return Math.max(...ratios) / narrowest <= 1.1 ? String(narrowest) : undefined;
  }

  const paintingRatio = frameRatio([heroPainting, ...paintings]);
  const heroWindowRatio = paintingRatio ?? String(heroPainting.src.img.w / heroPainting.src.img.h);
  const printRatio = frameRatio(prints);

  const paintingSeed = (i: number) => 1 + i;
  const printSeed = (i: number) => 1 + paintings.length + i;
  const filmSeed = (i: number) => 1 + paintings.length + prints.length + i;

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

  // Build Three.js data matching the exact same artworks, seeds, and aspect ratios
  const cardConfig: CardConfig = {
    frontImageUrl: extractPictureUrl(cardImage),
    name,
    email: m["site.email"](),
    emailLabel: m["card.email_label"](),
    instagramHandle: m["site.instagram_handle"](),
    instagramLabel: m["card.instagram_label"](),
    paypalHandle: m["site.paypal_handle"](),
    paypalLabel: m["card.paypal_label"]()
  };

  const paintingRatioNum = paintingRatio ? Number(paintingRatio) : undefined;
  const printRatioNum = printRatio ? Number(printRatio) : undefined;

  const heroGalleryItem: GalleryItem = {
    id: "hero-glass",
    kind: "picture",
    group: "hero",
    title: heroPainting.title ?? untitled,
    alt: heroPainting.alt,
    seed: 0,
    aspectRatio: heroPainting.src.img.w / heroPainting.src.img.h,
    frameRatio: paintingRatioNum,
    imageUrl: extractPictureUrl(heroPainting.src)
  };

  const paintingGalleryItems: GalleryItem[] = paintings.map((art, i) => ({
    id: `painting-${i}`,
    kind: "picture",
    group: "painting",
    title: art.title ?? untitled,
    alt: art.alt,
    seed: paintingSeed(i),
    aspectRatio: art.src.img.w / art.src.img.h,
    frameRatio: paintingRatioNum,
    imageUrl: extractPictureUrl(art.src)
  }));

  const printGalleryItems: GalleryItem[] = prints.map((art, i) => ({
    id: `print-${i}`,
    kind: "picture",
    group: "print",
    title: art.title ?? untitled,
    alt: art.alt,
    seed: printSeed(i),
    aspectRatio: art.src.img.w / art.src.img.h,
    frameRatio: printRatioNum,
    imageUrl: extractPictureUrl(art.src)
  }));

  const filmGalleryItems: GalleryItem[] = films.map((film, i) => ({
    id: `film-${i}`,
    kind: "film",
    group: "film",
    title: film.title ?? untitled,
    alt: film.label,
    seed: filmSeed(i),
    aspectRatio: 16 / 9,
    imageUrl: film.poster,
    videoUrl: film.src,
    mobileVideoUrl: film.mobileSrc
  }));

  let useWebGL = $state(false);

  function supportsWebGL(): boolean {
    try {
      const testCanvas = document.createElement("canvas");
      const gl = testCanvas.getContext("webgl2") || testCanvas.getContext("webgl");
      return Boolean(gl);
    } catch {
      return false;
    }
  }

  onMount(() => {
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMode = () => {
      useWebGL = !reducedQuery.matches && supportsWebGL();
    };
    updateMode();
    reducedQuery.addEventListener("change", updateMode);
    return () => {
      reducedQuery.removeEventListener("change", updateMode);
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

{#if useWebGL}
  <SpatialGallery
    card={cardConfig}
    heroPainting={heroGalleryItem}
    paintings={paintingGalleryItems}
    prints={printGalleryItems}
    films={filmGalleryItems}
    {paintingRatio}
    {printRatio}
    {heroWindowRatio}
    onContextLost={() => {
      useWebGL = false;
    }}
  />
{:else}
  <!-- SSR, reduced-motion, and WebGL-unavailable fallback: exact master HTML/CSS page -->
  <div class="landing">
    <main>
      <h1 class="visually-hidden">{name}</h1>

      <div class="hero" id="contact" {@attach scrollThrow()}>
        <div class="hero-view">
          <div class="card-throw">
            <BusinessCard />
          </div>
        </div>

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
{/if}

<style>
  .landing {
    --card-reserved: 5rem;
    --gallery-pad: clamp(1.25rem, 4vw, 3rem);
    --gap-row: clamp(4rem, 9vw, 7rem);
    --gap-col: clamp(2rem, 6vw, 5rem);

    overflow-x: clip;
    position: relative;
    display: flow-root;
  }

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
    transform-origin: 50% 250vh;
    transform-origin: 50% 250svh;
  }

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

  .hero-frame-view {
    --fit-screen: max(14rem, calc((100svh - var(--card-reserved)) * 0.7));
    max-width: var(--max-width-gallery);
    margin-inline: auto;
    padding: var(--space-md) var(--gallery-pad) var(--gap-row);
  }

  .card-throw {
    display: flex;
    justify-content: center;
    width: 100%;
  }

  .hero-frame {
    width: min(100%, 26rem, var(--fit-screen));
  }

  @media (min-width: 640px) {
    .hero-frame {
      width: min((100% - var(--gap-col)) / 2, var(--fit-screen));
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    .hero-view {
      position: sticky;
      top: 0;
      z-index: 1;
      height: 100vh;
      height: 100svh;
      pointer-events: none;
    }

    .card-throw > :global(*) {
      pointer-events: auto;
    }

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

    .card-throw {
      animation:
        hero-card-throw linear both,
        hero-card-recede linear both;
    }

    @supports (animation-timeline: scroll()) {
      .landing::before,
      .hero-frame {
        animation: hero-approach linear both;
      }

      .card-throw,
      .landing::before,
      .hero-frame {
        animation-timeline: scroll(root);
        animation-range: 0 100svh;
      }
    }

    @supports not (animation-timeline: scroll()) {
      .card-throw {
        animation-duration: 1s;
        animation-play-state: paused;
      }
    }
  }

  @keyframes -global-hero-card-throw {
    from {
      translate: 0 0;
      rotate: 0deg;
      animation-timing-function: cubic-bezier(0.32, 0, 0.67, 0);
    }

    85%,
    to {
      translate: 0 calc(-50vh - 100%);
      rotate: -7deg;
    }
  }

  @keyframes -global-hero-card-recede {
    from {
      scale: 1;
      animation-timing-function: cubic-bezier(0.37, 0, 0.63, 1);
    }

    85%,
    to {
      scale: 0.55;
    }
  }

  @keyframes -global-hero-approach {
    from {
      scale: calc(1 / 1.4);
      animation-timing-function: cubic-bezier(0.37, 0, 0.63, 1);
    }

    to {
      scale: 1;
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
