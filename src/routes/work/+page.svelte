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

  // Titles are artwork names (not translated); untitled pieces only show their catalog number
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

  /** Continuous catalog numbering across all sections: "Fig. 01", "Fig. 02", … */
  const fig = (index: number) => `Fig. ${String(index + 1).padStart(2, "0")}`;

  // Paintings: two columns; prints: three (one column at ≤720px)
  const paintingSizes = "(min-width: 1120px) 510px, (min-width: 721px) 45vw, 100vw";
  const printSizes = "(min-width: 1120px) 330px, (min-width: 721px) 29vw, 100vw";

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

      <div class="grid grid-paintings">
        {#each paintings as artwork, index (artwork.src)}
          <GalleryImage
            src={artwork.src}
            alt={artwork.alt}
            catalogNumber={fig(index)}
            infoText={artwork.title}
            sizes={paintingSizes}
            loading={index < 2 ? "eager" : "lazy"}
          />
        {/each}
      </div>

      <div class="grid grid-prints">
        {#each prints as artwork, index (artwork.src)}
          <GalleryImage
            src={artwork.src}
            alt={artwork.alt}
            catalogNumber={fig(paintings.length + index)}
            infoText={artwork.title}
            sizes={printSizes}
          />
        {/each}
      </div>
    </section>

    <section aria-labelledby="films-heading">
      <h2 id="films-heading" class="section-heading">{m["work.films_heading"]()}</h2>

      <div class="films">
        {#each films as film, index (film.src)}
          <GalleryVideo
            src={film.src}
            poster={film.poster}
            ariaLabel={film.label}
            catalogNumber={fig(paintings.length + prints.length + index)}
            infoText={film.title}
            width={1920}
            height={1080}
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
    max-width: var(--max-width-gallery);
    margin: 0 auto;
    padding: clamp(1.5rem, 4vw, 3.5rem) clamp(1.25rem, 4vw, 3rem);
  }

  .work-header {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding-bottom: var(--space-md);
    margin-bottom: var(--space-lg);
    border-bottom: 1px solid var(--border-color);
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
    font-size: clamp(1.85rem, 3.5vw, 2.75rem);
    font-weight: 400;
    line-height: 1.15;
    letter-spacing: -0.01em;
  }

  section {
    margin-bottom: var(--space-xl);
  }

  .section-heading {
    margin-bottom: var(--space-md);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    font-weight: 400;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--muted-color);
  }

  .grid {
    display: grid;
    gap: var(--space-lg) clamp(1.5rem, 4vw, 3rem);
    align-items: start;
  }

  .grid-paintings {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    margin-bottom: var(--space-lg);
  }

  .grid-prints {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .films {
    display: grid;
    gap: var(--space-lg);
    max-width: 860px;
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

  @media (max-width: 720px) {
    .grid-paintings,
    .grid-prints {
      grid-template-columns: 1fr;
    }
  }
</style>
