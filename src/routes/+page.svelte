<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/state";
  import type { Picture } from "vite-imagetools";
  import { GalleryImage, GalleryVideo } from "$lib/components";
  import BusinessCard from "$lib/components/BusinessCard.svelte";
  import SpatialGallery from "$lib/components/SpatialGallery.svelte";
  import { isWebGLAvailable } from "$lib/gallery/room-controller";
  import type { GalleryItem } from "$lib/gallery/types";
  import { m } from "$lib/paraglide/messages.js";
  import { baseLocale, getLocale, locales, type Locale } from "$lib/paraglide/runtime";
  import { localizedUrl, ogLocales } from "$lib/seo";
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
  import filmHandsPoster from "$lib/assets/work/film-hands-poster.jpg?w=1280&quality=70&format=webp";
  import filmHandsLqip from "$lib/assets/work/film-hands-poster.jpg?w=32&format=webp&quality=40&blur=0.6&inline";
  import filmKiss from "$lib/assets/work/film-kiss.mp4";
  import filmKissPoster from "$lib/assets/work/film-kiss-poster.jpg?w=1280&quality=70&format=webp";
  import filmKissLqip from "$lib/assets/work/film-kiss-poster.jpg?w=32&format=webp&quality=40&blur=0.6&inline";
  import filmWhale from "$lib/assets/work/film-whale.mp4";
  import filmWhalePoster from "$lib/assets/work/film-whale-poster.jpg?w=1280&quality=70&format=webp";
  import filmWhaleLqip from "$lib/assets/work/film-whale-poster.jpg?w=32&format=webp&quality=40&blur=0.6&inline";

  type Artwork = { id: string; src: Picture; placeholder: string; alt: string; title?: string };
  type Film = {
    id: string;
    src: string;
    poster: string;
    placeholder: string;
    label: string;
    title?: string;
  };

  const untitled = m["work.untitled"]();

  // Titles are artwork names (not translated), shown on a sticker on the back of each frame
  // ("Untitled" otherwise).
  const paintings: Artwork[] = [
    {
      id: "painting-glass",
      src: paintingGlass,
      placeholder: paintingGlassLqip,
      alt: m["work.glass_alt"]()
    },
    {
      id: "painting-yellow",
      src: paintingYellow,
      placeholder: paintingYellowLqip,
      alt: m["work.yellow_alt"]()
    },
    {
      id: "painting-spoon",
      src: paintingSpoon,
      placeholder: paintingSpoonLqip,
      alt: m["work.spoon_alt"]()
    }
  ];

  const prints: Artwork[] = [
    {
      id: "print-lettering",
      src: printLettering,
      placeholder: printLetteringLqip,
      alt: m["work.lettering_alt"]()
    },
    {
      id: "print-eye",
      src: printEye,
      placeholder: printEyeLqip,
      alt: m["work.eye_alt"]()
    },
    {
      id: "print-table",
      src: printTable,
      placeholder: printTableLqip,
      alt: m["work.table_alt"]()
    }
  ];

  const films: Film[] = [
    {
      id: "film-hands",
      src: filmHands,
      poster: filmHandsPoster,
      placeholder: filmHandsLqip,
      label: m["work.hands_label"](),
      title: "Hände"
    },
    {
      id: "film-kiss",
      src: filmKiss,
      poster: filmKissPoster,
      placeholder: filmKissLqip,
      label: m["work.kiss_label"](),
      title: "Kuss"
    },
    {
      id: "film-whale",
      src: filmWhale,
      poster: filmWhalePoster,
      placeholder: filmWhaleLqip,
      label: m["work.whale_label"](),
      title: "Whale"
    }
  ];

  const galleryItems: GalleryItem[] = [
    ...paintings.map((art, i) => ({
      id: art.id,
      kind: "painting" as const,
      bay: 0 as const,
      title: art.title ?? untitled,
      alt: art.alt,
      seed: i,
      aspect: art.src.img.w / art.src.img.h,
      picture: art.src,
      placeholder: art.placeholder
    })),
    ...prints.map((art, i) => ({
      id: art.id,
      kind: "print" as const,
      bay: 1 as const,
      title: art.title ?? untitled,
      alt: art.alt,
      seed: paintings.length + i,
      aspect: art.src.img.w / art.src.img.h,
      picture: art.src,
      placeholder: art.placeholder
    })),
    ...films.map((film, i) => ({
      id: film.id,
      kind: "film" as const,
      bay: 2 as const,
      title: film.title ?? untitled,
      alt: film.label,
      seed: paintings.length + prints.length + i,
      aspect: 16 / 9,
      videoSrc: film.src,
      posterSrc: film.poster,
      placeholder: film.placeholder
    }))
  ];

  function frameRatio(artworks: Artwork[]) {
    const ratios = artworks.map(({ src }) => src.img.w / src.img.h);
    const narrowest = Math.min(...ratios);
    return Math.max(...ratios) / narrowest <= 1.1 ? String(narrowest) : undefined;
  }

  const paintingRatio = frameRatio(paintings);
  const printRatio = frameRatio(prints);

  const paintingSizes = "(min-width: 1120px) 392px, (min-width: 640px) 36vw, 80vw";
  const printSizes =
    "(min-width: 1120px) 252px, (min-width: 1000px) 24vw, (min-width: 640px) 36vw, 80vw";

  const locale = getLocale();
  const name = m["site.name"]();
  const email = m["site.email"]();
  const instagramHandle = m["site.instagram_handle"]();
  const paypalHandle = m["site.paypal_handle"]();
  const description = m["card.meta_description"]({ name });

  const origin = $derived(page.data.origin ?? page.url.origin);
  const urlFor = (target: Locale) => localizedUrl(origin, "/", target);
  const canonical = $derived(urlFor(locale));

  // Progressive enhancement: SSR renders the static HTML fallback; on mount, upgrade to the
  // full-viewport Three.js WebGL spatial gallery room when WebGL is available and reduced motion
  // is not requested. Falls back cleanly on webglcontextlost or reduced-motion toggle.
  let webglReady = $state(false);
  let contextLost = $state(false);
  let reducedMotion = $state(false);

  const useSpatialRoom = $derived(webglReady && !contextLost && !reducedMotion);

  onMount(() => {
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotion = mql.matches;
    webglReady = isWebGLAvailable();

    const onMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
    };
    mql.addEventListener("change", onMotionChange);
    return () => mql.removeEventListener("change", onMotionChange);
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

{#if useSpatialRoom}
  <SpatialGallery items={galleryItems} onContextLost={() => (contextLost = true)} />
{:else}
  <!-- Static HTML fallback (SSR, non-WebGL, webglcontextlost, or prefers-reduced-motion: reduce) -->
  <div class="fallback-landing">
    <main>
      <h1 class="visually-hidden">{name}</h1>

      <section class="fallback-hero" id="contact">
        <div class="fallback-card-wrap">
          <BusinessCard />
        </div>
      </section>

      <div class="fallback-gallery" id="work">
        <section aria-labelledby="pictures-heading">
          <h2 id="pictures-heading" class="visually-hidden">{m["work.pictures_heading"]()}</h2>

          <div class="paintings" style:--frame-ratio={paintingRatio}>
            {#each paintings as artwork, i (artwork.id)}
              <GalleryImage
                src={artwork.src}
                placeholder={artwork.placeholder}
                alt={artwork.alt}
                backLabel={artwork.title ?? untitled}
                sizes={paintingSizes}
                loading={i === 0 ? "eager" : "lazy"}
                seed={i}
                pictureFrame
              />
            {/each}
          </div>

          <div class="prints" style:--frame-ratio={printRatio}>
            {#each prints as artwork, i (artwork.id)}
              <GalleryImage
                src={artwork.src}
                placeholder={artwork.placeholder}
                alt={artwork.alt}
                backLabel={artwork.title ?? untitled}
                sizes={printSizes}
                seed={paintings.length + i}
                pictureFrame
              />
            {/each}
          </div>
        </section>

        <section aria-labelledby="films-heading">
          <h2 id="films-heading" class="visually-hidden">{m["work.films_heading"]()}</h2>

          <div class="films">
            {#each films as film, i (film.id)}
              <GalleryVideo
                src={film.src}
                poster={film.poster}
                placeholder={film.placeholder}
                ariaLabel={film.label}
                backLabel={film.title ?? untitled}
                seed={paintings.length + prints.length + i}
                width={1920}
                height={1080}
                pictureFrame
              />
            {/each}
          </div>
        </section>
      </div>
    </main>

    <footer class="fallback-footer">
      <div class="fallback-footer-inner">
        <span class="fallback-artist">{name}</span>
        <nav class="fallback-links" aria-label={m["gallery.contact_links"]()}>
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
  </div>
{/if}

<style>
  .fallback-landing {
    --card-reserved: 5rem;
    --gallery-pad: clamp(1.25rem, 4vw, 3rem);
    --gap-row: clamp(4rem, 9vw, 7rem);
    --gap-col: clamp(2rem, 6vw, 5rem);
    overflow-x: clip;
    display: flow-root;
  }

  .fallback-hero {
    min-height: 70svh;
    display: grid;
    place-items: center;
    padding: var(--space-lg) clamp(1rem, 4vw, 2rem);
  }

  .fallback-card-wrap {
    width: 100%;
    display: flex;
    justify-content: center;
  }

  .fallback-gallery {
    max-width: var(--max-width-gallery);
    margin: 0 auto;
    padding: 0 var(--gallery-pad);
  }

  .fallback-gallery section {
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

  .fallback-footer {
    border-top: 1px solid var(--border-color);
    background-color: var(--surface-color);
  }

  .fallback-footer-inner {
    max-width: 1440px;
    margin: 0 auto;
    padding: 1.25rem clamp(1rem, 4vw, 3.5rem);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem 1.5rem;
  }

  .fallback-artist {
    font-family: var(--font-serif);
    font-size: 0.875rem;
    color: var(--text-color);
  }

  .fallback-links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1.25rem;
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    color: var(--muted-color);
  }

  .fallback-links a {
    color: inherit;
    text-decoration: none;
  }

  .fallback-links a:hover {
    color: var(--text-color);
  }

  .fallback-links a:focus-visible {
    outline: 2px solid var(--accent-color);
    outline-offset: 3px;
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
