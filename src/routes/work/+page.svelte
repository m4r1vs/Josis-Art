<script lang="ts">
  import { page } from "$app/state";
  import type { Picture } from "vite-imagetools";
  import { GalleryImage, GalleryVideo, LanguageSwitcher } from "$lib/components";
  import { m } from "$lib/paraglide/messages.js";
  import {
    baseLocale,
    getLocale,
    localizeHref,
    locales,
    type Locale
  } from "$lib/paraglide/runtime";
  import { localizedUrl, ogLocales } from "$lib/seo";
  import paintingBottles from "$lib/assets/work/painting-bottles.jpg?enhanced";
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

  // Titles are artwork names (not translated); untitled pieces have no placard
  const paintings: Artwork[] = [
    { src: paintingBottles, alt: m["work.bottles_alt"](), title: "Flaschen" },
    { src: paintingGlass, alt: m["work.glass_alt"]() },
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

  // Rendered artwork width inside frame + mat (≈ 83% of the column): paintings two columns from
  // 640px, prints three from 1000px (two otherwise), one column (max 26rem) on phones
  const paintingSizes = "(min-width: 1120px) 392px, (min-width: 640px) 36vw, 80vw";
  const printSizes =
    "(min-width: 1120px) 252px, (min-width: 1000px) 24vw, (min-width: 640px) 36vw, 80vw";

  // localizeHref yields "/de/" for the root, which SvelteKit redirects to "/de"
  const homeHref = localizeHref("/").replace(/(.)\/$/, "$1");

  const locale = getLocale();
  const name = m["site.name"]();
  const title = m["work.meta_title"]({ name });
  const description = m["work.meta_description"]({ name });

  const origin = $derived(page.data.origin ?? page.url.origin);
  const urlFor = (target: Locale) => localizedUrl(origin, "/work", target);
  const canonical = $derived(urlFor(locale));
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={canonical} />
  {#each locales as alternate (alternate)}
    <link rel="alternate" hreflang={alternate} href={urlFor(alternate)} />
  {/each}
  <link rel="alternate" hreflang="x-default" href={urlFor(baseLocale)} />

  <meta property="og:type" content="website" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content={canonical} />
  <meta property="og:site_name" content={name} />
  <meta property="og:locale" content={ogLocales[locale]} />
  {#each locales.filter((other) => other !== locale) as alternate (alternate)}
    <meta property="og:locale:alternate" content={ogLocales[alternate]} />
  {/each}
</svelte:head>

<div class="work-page">
  <header class="work-header">
    <a class="artist" href={homeHref}>{name}</a>
    <h1>{m["work.heading"]()}</h1>
  </header>

  <main>
    <section aria-labelledby="pictures-heading">
      <h2 id="pictures-heading" class="section-heading">{m["work.pictures_heading"]()}</h2>

      <div class="paintings" style:--frame-ratio={paintingRatio}>
        {#each paintings as artwork, index (artwork.src)}
          <GalleryImage
            src={artwork.src}
            alt={artwork.alt}
            infoText={artwork.title}
            sizes={paintingSizes}
            loading={index < 2 ? "eager" : "lazy"}
            pictureFrame
          />
        {/each}
      </div>

      <div class="prints" style:--frame-ratio={printRatio}>
        {#each prints as artwork (artwork.src)}
          <GalleryImage
            src={artwork.src}
            alt={artwork.alt}
            infoText={artwork.title}
            sizes={printSizes}
            pictureFrame
          />
        {/each}
      </div>
    </section>

    <section aria-labelledby="films-heading">
      <h2 id="films-heading" class="section-heading">{m["work.films_heading"]()}</h2>

      <div class="films">
        {#each films as film (film.src)}
          <GalleryVideo
            src={film.src}
            poster={film.poster}
            ariaLabel={film.label}
            infoText={film.title}
            width={1920}
            height={1080}
            pictureFrame
          />
        {/each}
      </div>
    </section>
  </main>

  <footer class="work-footer">
    <a href={homeHref}>{m["work.back_link"]()}</a>
    <LanguageSwitcher />
  </footer>
</div>

<style>
  .work-page {
    --gap-row: clamp(3.5rem, 8vw, 6rem);
    --gap-col: clamp(2rem, 6vw, 5rem);
    max-width: var(--max-width-gallery);
    margin: 0 auto;
    padding: clamp(2rem, 5vw, 4rem) clamp(1.25rem, 4vw, 3rem) clamp(1.5rem, 4vw, 3rem);
  }

  .work-header {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    margin-bottom: clamp(3.5rem, 9vw, 6.5rem);
  }

  .artist {
    align-self: flex-start;
    font-family: var(--font-mono);
    font-size: 0.75rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--accent-color);
    text-decoration: none;
  }

  .artist:hover {
    text-decoration: underline;
    text-underline-offset: 4px;
  }

  h1 {
    font-size: clamp(2.75rem, 7vw, 4.75rem);
    font-weight: 400;
    line-height: 1;
    letter-spacing: -0.02em;
  }

  section {
    margin-bottom: clamp(4.5rem, 11vw, 8rem);
  }

  /* Section title with a hairline running out to the right edge */
  .section-heading {
    display: flex;
    align-items: center;
    gap: var(--space-md);
    margin-bottom: clamp(2.25rem, 5vw, 3.5rem);
    font-size: clamp(1.375rem, 2.4vw, 1.75rem);
    font-weight: 400;
    font-style: italic;
    line-height: 1.2;
  }

  .section-heading::after {
    content: "";
    flex: 1;
    border-top: 1px solid var(--border-color);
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

  .work-footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: baseline;
    gap: 1rem 2rem;
    padding-top: var(--space-md);
    border-top: 1px solid var(--border-color);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--muted-color);
  }

  .work-footer a {
    color: var(--text-color);
    text-decoration: underline;
    text-underline-offset: 4px;
  }

  .work-footer a:hover {
    color: var(--accent-color);
  }

  .artist:focus-visible,
  .work-footer a:focus-visible {
    outline: 2px solid var(--accent-color);
    outline-offset: 3px;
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
