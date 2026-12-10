<script lang="ts">
  import { page } from "$app/state";
  import type { Picture } from "vite-imagetools";
  import { ContactLinks, GalleryImage, GalleryVideo } from "$lib/components";
  import BusinessCard from "$lib/components/BusinessCard.svelte";
  import { m } from "$lib/paraglide/messages.js";
  import { baseLocale, getLocale, locales, type Locale } from "$lib/paraglide/runtime";
  import { scrollThrow } from "$lib/scroll-throw";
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
  <header class="studio-strip">
    <a class="studio-name" href="#contact">{name}</a>
    <nav class="studio-nav" aria-label={m["nav.contact"]()}>
      <ContactLinks variant="compact" />
    </nav>
  </header>

  <main>
    <!-- The name is printed on the back, which turns inert whenever the artwork is shown -->
    <h1 class="visually-hidden">{name}</h1>

    <!-- Scrolling throws the card out the way it flew in, while the first picture scrolls up
         beneath it -->
    <div class="hero" id="contact" {@attach scrollThrow()}>
      <div class="hero-view">
        <div class="card-throw">
          <BusinessCard />
          <p class="card-caption">{m["card.flip_hint"]()}</p>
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

  <footer class="gallery-footer">
    <p class="footer-name">{name}</p>
    <ContactLinks variant="full" />
  </footer>
</div>

<style>
  .landing {
    /* Block padding of the hero view plus caption and top strip air; keeps the card within one screen */
    --card-reserved: 6.5rem;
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

  /* Fixed top-edge studio strip: transparent fade over the gallery wall, strictly single-row and
     under 48px tall; only interactive controls capture pointer events */
  .studio-strip {
    position: fixed;
    top: 0;
    inset-inline: 0;
    z-index: 10;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.5rem clamp(0.75rem, 4vw, 3rem);
    background: linear-gradient(
      to bottom,
      color-mix(in srgb, var(--bg-color) 82%, transparent) 0%,
      color-mix(in srgb, var(--bg-color) 55%, transparent) 65%,
      transparent 100%
    );
    pointer-events: none;
  }

  .studio-name {
    pointer-events: auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--font-serif);
    font-size: clamp(0.9375rem, 2.2vw, 1.375rem);
    font-weight: 400;
    line-height: 1.2;
    letter-spacing: -0.01em;
    color: var(--text-color);
    text-decoration: none;
    padding-block: 0.125rem;
    transition: color 0.18s ease;
  }

  .studio-name:hover {
    color: var(--accent-color);
  }

  .studio-name:focus-visible {
    outline: 2px solid var(--accent-color);
    outline-offset: 3px;
  }

  .studio-nav {
    flex-shrink: 0;
  }

  /* Full width: the card is an inline-size container (no intrinsic width), so a shrink-to-fit
     wrapper would collapse it */
  .card-throw {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
  }

  .card-caption {
    margin-top: 1.25rem;
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: var(--muted-color);
    text-align: center;
    pointer-events: none;
    user-select: none;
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

  /* Scrubbed layout: the card's view sticks for one screen of scrolling, during which the card
     is thrown up and off (the inverse of its fly-in) and shrinks away into the room, while the
     frame's view scrolls up beneath it like the rest of the page and we walk up to the wall (wall
     and first painting zoom in together). At the end of that screen the frame is centred (where
     `/#work` lands) at natural scale, then everything scrolls on */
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

    .card-throw > .card-caption {
      pointer-events: none;
    }

    /* Centred on screen once its view reaches the top (the end of the hero, where `/#work`
       lands, and the zoom's origin, 150svh down the page): half a screen above the frame's centre,
       but only the row gap beneath it (a full screen would leave a large hole above the gallery).
       That needs the frame's height, worked out from the same sizes the frame uses: its width
       (as .hero-frame; padding percentages resolve against the hero's width, so --content is the
       view's content box), the moulding and mat (GalleryFigure: 1.6cqi / 7cqi of that width,
       mat 1.15× at the bottom) and the mat window's aspect ratio */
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

    /* Keyframes of the animated properties themselves (not a progress custom property), so the
       compositor can run them in step with scrolling instead of restyling the card every frame.
       Names are global and share the `hero-` prefix, which scroll-throw.ts looks for */
    .card-throw {
      animation:
        hero-card-throw linear both,
        hero-card-recede linear both;
    }

    /* The `animation` shorthand resets the timeline and range, so they come after it. The
       approach zoom only exists here: its start (71%) is not a resting state, so a paused
       fallback would leave wall and painting small until a script scrubs them */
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

    /* Elsewhere scroll-throw.ts scrubs the paused throw (1s = the whole screen of scrolling);
       without JavaScript the card stays at rest and the frame still scrolls into view. There is
       no zoom: the wall scrolls with the page at natural scale */
    @supports not (animation-timeline: scroll()) {
      .card-throw {
        animation-duration: 1s;
        animation-play-state: paused;
      }
    }
  }

  /* Thrown up and off like a throw (ease-in), tilting the way it flew in (`card-drop`). It
     lingers, shrunk, above the painting rising beneath it and has left the screen at 85%, so the
     frame rises alone into the centre for the rest. Half the view plus the card's own height
     clears the top whatever the card's scale */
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

  /* ... shrinking steadily as it goes, as if thrown away into the room, so mid-scroll a small card
     hangs above the large painting rising beneath it */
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

  /* Meanwhile we walk up to the wall: the wall and the rising first painting grow together about
     the painting's centre (each point of the frame stays on its spot of the wall), ending at
     natural scale, where the rest of the page hangs */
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

  .gallery-footer {
    max-width: var(--max-width-gallery);
    margin: 0 auto;
    padding: var(--space-lg) var(--gallery-pad) var(--space-xl);
    border-top: 1px solid var(--border-color);
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-sm);
  }

  .footer-name {
    font-family: var(--font-serif);
    font-size: clamp(1.125rem, 2.2vw, 1.375rem);
    line-height: 1.2;
    letter-spacing: -0.01em;
    color: var(--text-color);
  }

  @media (min-width: 720px) {
    .gallery-footer {
      flex-direction: row;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--space-md);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .studio-name {
      transition: none;
    }
  }

  @media (forced-colors: active) {
    .studio-name {
      color: LinkText;
    }

    .studio-name:focus-visible {
      outline-color: Highlight;
    }

    .gallery-footer {
      border-top-color: CanvasText;
    }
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
