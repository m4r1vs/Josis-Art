<script lang="ts">
  import { page } from "$app/state";
  import type { Picture } from "vite-imagetools";
  import { GalleryImage, GalleryVideo, LanguageSwitcher } from "$lib/components";
  import BusinessCard from "$lib/components/BusinessCard.svelte";
  import { m } from "$lib/paraglide/messages.js";
  import { baseLocale, getLocale, locales, type Locale } from "$lib/paraglide/runtime";
  import { scrollThrow } from "$lib/scroll-throw";
  import { localizedUrl, ogLocales } from "$lib/seo";
  import paintingGlass from "$lib/assets/work/painting-glass.jpg?enhanced";
  import paintingYellow from "$lib/assets/work/painting-yellow.jpg?enhanced";
  import paintingSpoon from "$lib/assets/work/painting-spoon.jpg?enhanced";
  import printLettering from "$lib/assets/work/print-lettering.jpg?enhanced";
  import printEye from "$lib/assets/work/print-eye.jpg?enhanced";
  import printTable from "$lib/assets/work/print-table.jpg?enhanced";
  import filmHands from "$lib/assets/work/film-hands.mp4";
  import filmHandsPoster from "$lib/assets/work/film-hands-poster.jpg";
  import filmKiss from "$lib/assets/work/film-kiss.mp4";
  import filmKissPoster from "$lib/assets/work/film-kiss-poster.jpg";
  import filmWhale from "$lib/assets/work/film-whale.mp4";
  import filmWhalePoster from "$lib/assets/work/film-whale-poster.jpg";

  type Artwork = { src: Picture; alt: string; title?: string };
  type Film = { src: string; poster: string; label: string; title?: string };

  // Titles are artwork names (not translated), shown on a sticker on the back of each frame
  // ("Untitled" otherwise). The first picture hangs beneath the business card
  const heroPainting: Artwork = { src: paintingGlass, alt: m["work.glass_alt"]() };

  const paintings: Artwork[] = [
    { src: paintingYellow, alt: m["work.yellow_alt"]() },
    { src: paintingSpoon, alt: m["work.spoon_alt"]() }
  ];

  const prints: Artwork[] = [
    { src: printLettering, alt: m["work.lettering_alt"]() },
    { src: printEye, alt: m["work.eye_alt"]() },
    { src: printTable, alt: m["work.table_alt"]() }
  ];

  const films: Film[] = [
    { src: filmHands, poster: filmHandsPoster, label: m["work.hands_label"](), title: "Hände" },
    { src: filmKiss, poster: filmKissPoster, label: m["work.kiss_label"](), title: "Kuss" },
    { src: filmWhale, poster: filmWhalePoster, label: m["work.whale_label"](), title: "Whale" }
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

  const paintingRatio = frameRatio(paintings);
  const printRatio = frameRatio(prints);

  // Rendered artwork width inside frame + mat (≈ 83% of the column): the hero frame is at most
  // 22rem wide; paintings two columns from 640px, prints three from 1000px (two otherwise), one
  // column (max 26rem) on phones
  const untitled = m["work.untitled"]();
  const heroSizes = "(min-width: 480px) 292px, 70vw";
  const paintingSizes = "(min-width: 1120px) 392px, (min-width: 640px) 36vw, 80vw";
  const printSizes =
    "(min-width: 1120px) 252px, (min-width: 1000px) 24vw, (min-width: 640px) 36vw, 80vw";

  const locale = getLocale();
  const name = m["site.name"]();
  const description = m["card.meta_description"]({ name });

  const origin = $derived(page.data.origin ?? page.url.origin);
  const urlFor = (target: Locale) => localizedUrl(origin, "/", target);
  const canonical = $derived(urlFor(locale));

  let hero = $state<HTMLElement>();

  /** "Contact": scroll back up smoothly, so the card visibly flies back in */
  function toContact(event: MouseEvent) {
    if (!hero || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
    // Like following the fragment: sequential focus continues from the card
    hero.focus({ preventScroll: true });
  }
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

<div class="landing">
  <main>
    <!-- The name is printed on the back, which turns inert whenever the artwork is shown -->
    <h1 class="visually-hidden">{name}</h1>

    <!-- Scrolling throws the card out the way it flew in and reveals the first picture beneath -->
    <div class="hero" id="contact" tabindex="-1" bind:this={hero} {@attach scrollThrow()}>
      <!-- `/#work` (the old /work URL redirects here) lands where the frame is fully revealed -->
      <span id="work" class="work-anchor" aria-hidden="true"></span>

      <div class="hero-view">
        <div class="card-throw">
          <BusinessCard />
        </div>

        <div class="hero-frame">
          <GalleryImage
            src={heroPainting.src}
            alt={heroPainting.alt}
            backLabel={heroPainting.title ?? untitled}
            sizes={heroSizes}
            loading="eager"
            pictureFrame
          />
        </div>
      </div>
    </div>

    <div class="gallery">
      <section aria-labelledby="pictures-heading">
        <h2 id="pictures-heading" class="visually-hidden">{m["work.pictures_heading"]()}</h2>

        <div class="paintings" style:--frame-ratio={paintingRatio}>
          {#each paintings as artwork (artwork.src)}
            <GalleryImage
              src={artwork.src}
              alt={artwork.alt}
              backLabel={artwork.title ?? untitled}
              sizes={paintingSizes}
              pictureFrame
            />
          {/each}
        </div>

        <div class="prints" style:--frame-ratio={printRatio}>
          {#each prints as artwork (artwork.src)}
            <GalleryImage
              src={artwork.src}
              alt={artwork.alt}
              backLabel={artwork.title ?? untitled}
              sizes={printSizes}
              pictureFrame
            />
          {/each}
        </div>
      </section>

      <section aria-labelledby="films-heading">
        <h2 id="films-heading" class="visually-hidden">{m["work.films_heading"]()}</h2>

        <div class="films">
          {#each films as film (film.src)}
            <GalleryVideo
              src={film.src}
              poster={film.poster}
              ariaLabel={film.label}
              backLabel={film.title ?? untitled}
              width={1920}
              height={1080}
              pictureFrame
            />
          {/each}
        </div>
      </section>
    </div>
  </main>

  <footer class="page-footer">
    <a href="#contact" onclick={toContact}>{m["work.contact_link"]()}</a>
    <LanguageSwitcher />
  </footer>
</div>

<style>
  /* Animated by the scroll timeline (or scroll-throw.ts), see the hero rules below */
  @property --hero-progress {
    syntax: "<number>";
    inherits: true;
    initial-value: 0;
  }

  .landing {
    /* Block padding of the hero view plus some air; keeps the card within one screen */
    --card-reserved: 5rem;
    --gallery-pad: clamp(1.25rem, 4vw, 3rem);

    /* Tilted / thrown card edges must never cause sideways scrolling (clip, unlike hidden,
       does not create a scroll container, so the sticky hero keeps working) */
    overflow-x: clip;
  }

  /* Hero, static layout (reduced motion): the card fills the first screen, the framed first
     picture follows beneath it in the normal flow */
  .hero {
    position: relative;
  }

  .hero:focus {
    outline: none;
  }

  .work-anchor {
    position: absolute;
    top: 100svh;
    left: 0;
  }

  .hero-view {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding-inline: clamp(1rem, 4vw, 2rem);
  }

  .card-throw {
    display: flex;
    justify-content: center;
    align-items: center;
    width: 100%;
    min-height: 100vh;
    min-height: 100svh;
    padding-block: var(--space-md);
  }

  /* About the card's footprint (its width; the frame fits within its height) */
  .hero-frame {
    width: min(100%, 22rem, max(14rem, calc((100svh - var(--card-reserved)) * 0.72)));
    padding-block: var(--space-md);
  }

  /* Scrubbed layout: the view sticks for one screen of scrolling, during which the card is
     thrown up and off (the inverse of its fly-in, accelerating like a throw) and the frame
     settles in beneath it; then the frame scrolls on with the gallery */
  @media (prefers-reduced-motion: no-preference) {
    .hero {
      /* Thrown over the first 75% of the sticky range, so the frame rests fully revealed for a
         moment (that is where `/#work` lands) */
      --throw: clamp(0, var(--hero-progress) / 0.75, 1);
      height: 200vh;
      height: 200svh;
    }

    .hero-view {
      position: sticky;
      top: 0;
      display: grid;
      place-items: center;
      height: 100vh;
      height: 100svh;
    }

    .hero-view > * {
      grid-area: 1 / 1;
    }

    .card-throw {
      position: relative;
      z-index: 1;
      translate: 0 calc(var(--throw) * var(--throw) * (-100vh - 100%));
      rotate: calc(var(--throw) * -7deg);
    }

    .hero-frame {
      opacity: clamp(0, (var(--throw) - 0.2) / 0.6, 1);
      scale: calc(0.96 + 0.04 * clamp(0, (var(--throw) - 0.1) / 0.8, 1));
      translate: 0 calc((1 - clamp(0, (var(--throw) - 0.1) / 0.8, 1)) * 0.75rem);
    }

    /* The `animation` shorthand resets the timeline, so it comes first */
    @supports (animation-timeline: scroll()) {
      .hero {
        animation: hero-progress linear both;
        animation-timeline: scroll(root);
        animation-range: 0 100svh;
      }
    }

    /* Without scroll-driven animations or JavaScript nothing moves the card: show the frame */
    @supports not (animation-timeline: scroll()) {
      .hero:not([data-throw="js"]) .hero-frame {
        opacity: 1;
      }
    }
  }

  @keyframes hero-progress {
    from {
      --hero-progress: 0;
    }

    to {
      --hero-progress: 1;
    }
  }

  .gallery {
    --gap-row: clamp(3.5rem, 8vw, 6rem);
    --gap-col: clamp(2rem, 6vw, 5rem);
    max-width: var(--max-width-gallery);
    margin: 0 auto;
    /* The hero view already leaves space beneath the centred frame */
    padding: clamp(1rem, 3vw, 2rem) var(--gallery-pad) 0;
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

  /* Same content width as the gallery */
  .page-footer {
    width: min(100% - 2 * var(--gallery-pad), var(--max-width-gallery) - 2 * var(--gallery-pad));
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: baseline;
    gap: 1rem 2rem;
    padding-block: var(--space-md) clamp(1.5rem, 4vw, 3rem);
    border-top: 1px solid var(--border-color);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--muted-color);
  }

  .page-footer a {
    color: var(--text-color);
    text-decoration: underline;
    text-underline-offset: 4px;
  }

  .page-footer a:hover {
    color: var(--accent-color);
  }

  .page-footer a:focus-visible {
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
