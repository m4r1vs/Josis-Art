<script lang="ts">
  import { onMount } from "svelte";
  import { Button, GalleryImage, GalleryVideo, LanguageSwitcher } from "$lib/components";
  import { m } from "$lib/paraglide/messages.js";
  import { localizeHref } from "$lib/paraglide/runtime";
  import art1 from "$lib/assets/art/art-1.jpeg?enhanced";
  import art2 from "$lib/assets/art/art-2.jpeg?enhanced";
  import art3 from "$lib/assets/art/art-3.jpeg?enhanced";
  import video1 from "$lib/assets/art/video-1.mp4";

  type ThemeMode = "system" | "light" | "dark";
  let themeMode = $state<ThemeMode>("system");

  // Diptych columns are roughly half the gallery width (single column at ≤720px)
  const diptychSizes = "(min-width: 1120px) 490px, (min-width: 721px) 44vw, 100vw";

  // data-theme lives on <html> and survives client-side navigation, so adopt
  // whatever is already applied instead of assuming "system" on every mount
  onMount(() => {
    const current = document.documentElement.dataset.theme;
    if (current === "light" || current === "dark") themeMode = current;
  });

  function setTheme(mode: ThemeMode) {
    themeMode = mode;
    if (mode === "system") {
      document.documentElement.removeAttribute("data-theme");
    } else {
      document.documentElement.setAttribute("data-theme", mode);
    }
  }
</script>

<svelte:head>
  <title>{m["demo.meta_title"]()}</title>
</svelte:head>

<div class="gallery-page">
  <header class="gallery-header">
    <div class="header-top">
      <div class="identity">
        <span class="catalog-tag">{m["demo.catalog_tag"]()}</span>
        <h1>{m["demo.heading"]()}</h1>
      </div>

      <div class="header-controls" role="group" aria-label={m["demo.appearance_controls"]()}>
        <Button
          secondary={themeMode !== "system"}
          onclick={() => setTheme("system")}
          aria-pressed={themeMode === "system"}
        >
          {m["demo.theme_system"]()}
        </Button>
        <Button
          secondary={themeMode !== "light"}
          onclick={() => setTheme("light")}
          aria-pressed={themeMode === "light"}
        >
          {m["demo.theme_light"]()}
        </Button>
        <Button
          secondary={themeMode !== "dark"}
          onclick={() => setTheme("dark")}
          aria-pressed={themeMode === "dark"}
        >
          {m["demo.theme_dark"]()}
        </Button>
        <Button href={localizeHref("/")} secondary>{m["demo.index_link"]()}</Button>
      </div>
    </div>

    <p class="curatorial-note">{m["demo.curatorial_note"]()}</p>
  </header>

  <main class="gallery-main">
    <!-- Section I: Exhibition Works (GalleryImage) -->
    <section class="exhibition-room" aria-labelledby="room-1-heading">
      <div class="room-header">
        <span class="room-number">{m["demo.room_label"]({ number: "I" })}</span>
        <h2 id="room-1-heading">{m["demo.room_image_heading"]()}</h2>
      </div>

      <!-- Featured Framed Work with Info Text -->
      <div class="featured-work">
        <GalleryImage
          src={art1}
          alt="Familienportrait"
          catalogNumber="Fig. 01"
          infoText="Familienportrait"
          framed
          loading="eager"
        />
      </div>

      <!-- Two-Column Diptych -->
      <div class="diptych-grid">
        <div class="diptych-column">
          <GalleryImage
            src={art2}
            alt="Lammsbräu"
            catalogNumber="Fig. 02"
            infoText="Lammsbräu"
            sizes={diptychSizes}
          />
        </div>

        <div class="diptych-column">
          <GalleryImage
            src={art3}
            alt="Kleine Kreatur"
            catalogNumber="Fig. 03"
            infoText="Kleine Kreatur"
            framed
            sizes={diptychSizes}
          />
        </div>
      </div>

      <!-- Minimal GalleryImage without infoText -->
      <div class="diptych-grid compact-grid">
        <div class="diptych-column">
          <p class="variant-caption">{m["demo.variant_with"]()} <code>infoText</code></p>
          <GalleryImage
            src={art3}
            alt="Kleine Kreatur"
            infoText="Kleine Kreatur"
            sizes={diptychSizes}
          />
        </div>

        <div class="diptych-column">
          <p class="variant-caption">{m["demo.variant_without"]()} <code>infoText</code></p>
          <GalleryImage src={art2} alt="Lammsbräu" sizes={diptychSizes} />
        </div>
      </div>
    </section>

    <!-- Section II: Moving Image Installation (GalleryVideo) -->
    <section class="exhibition-room" aria-labelledby="room-2-heading">
      <div class="room-header">
        <span class="room-number">{m["demo.room_label"]({ number: "II" })}</span>
        <h2 id="room-2-heading">{m["demo.room_video_heading"]()}</h2>
      </div>

      <div class="video-installation">
        <GalleryVideo
          src={video1}
          catalogNumber="Fig. 04"
          infoText="Atelier"
          framed
          width={1920}
          height={1080}
        />
      </div>
    </section>

    <!-- Section III: Interactive Controls (Button) -->
    <section class="exhibition-room" aria-labelledby="room-3-heading">
      <div class="room-header">
        <span class="room-number">{m["demo.room_label"]({ number: "III" })}</span>
        <h2 id="room-3-heading">{m["demo.room_button_heading"]()}</h2>
      </div>

      <div class="specimen-box">
        <div class="button-row">
          <div class="button-item">
            <span class="specimen-label">{m["demo.button_primary_label"]()}</span>
            <Button>{m["demo.button_primary_text"]()}</Button>
          </div>

          <div class="button-item">
            <span class="specimen-label"
              >{m["demo.button_secondary_label"]()} (<code>secondary</code>)</span
            >
            <Button secondary>{m["demo.button_secondary_text"]()}</Button>
          </div>

          <div class="button-item">
            <span class="specimen-label">{m["demo.button_anchor_label"]()} (<code>href</code>)</span
            >
            <Button
              href="https://www.instagram.com/josis.atelier/"
              target="_blank"
              rel="noopener noreferrer"
              secondary
            >
              {m["demo.button_anchor_text"]()}
            </Button>
          </div>

          <div class="button-item">
            <span class="specimen-label">{m["demo.button_disabled_label"]()}</span>
            <Button disabled>{m["demo.button_disabled_text"]()}</Button>
          </div>
        </div>
      </div>
    </section>

    <!-- Section IV: Typography & Color System -->
    <section class="exhibition-room" aria-labelledby="room-4-heading">
      <div class="room-header">
        <span class="room-number">{m["demo.room_label"]({ number: "IV" })}</span>
        <h2 id="room-4-heading">{m["demo.room_type_heading"]()}</h2>
      </div>

      <div class="type-grid">
        <div class="type-specimen">
          <span class="specimen-label">Reforma 1969 Blanca ({m["demo.weight_regular"]()})</span>
          <p class="sample-blanca">{m["demo.sample_regular"]()}</p>
        </div>

        <div class="type-specimen">
          <span class="specimen-label"
            >Reforma 1969 Blanca Itálica ({m["demo.weight_italic"]()})</span
          >
          <p class="sample-blanca-italic">{m["demo.sample_italic"]()}</p>
        </div>

        <div class="type-specimen">
          <span class="specimen-label">Reforma 1969 Negra ({m["demo.weight_bold"]()})</span>
          <p class="sample-negra">{m["demo.sample_bold"]()}</p>
        </div>

        <div class="type-specimen">
          <span class="specimen-label"
            >Reforma 1969 Negra Itálica ({m["demo.weight_bold_italic"]()})</span
          >
          <p class="sample-negra-italic">{m["demo.sample_bold_italic"]()}</p>
        </div>
      </div>

      <div class="swatch-grid" role="group" aria-label={m["demo.color_tokens"]()}>
        <div class="swatch swatch-bg">
          <span class="swatch-name">--bg-color</span>
          <span class="swatch-role">{m["demo.swatch_bg"]()}</span>
        </div>
        <div class="swatch swatch-surface">
          <span class="swatch-name">--surface-color</span>
          <span class="swatch-role">{m["demo.swatch_surface"]()}</span>
        </div>
        <div class="swatch swatch-text">
          <span class="swatch-name">--text-color</span>
          <span class="swatch-role">{m["demo.swatch_text"]()}</span>
        </div>
        <div class="swatch swatch-muted">
          <span class="swatch-name">--muted-color</span>
          <span class="swatch-role">{m["demo.swatch_muted"]()}</span>
        </div>
        <div class="swatch swatch-accent">
          <span class="swatch-name">--accent-color</span>
          <span class="swatch-role">{m["demo.swatch_accent"]()}</span>
        </div>
      </div>
    </section>
  </main>

  <footer class="gallery-footer">
    <span>{m["demo.footer_tagline"]()}</span>
    <div class="footer-links">
      <LanguageSwitcher />
      <a href={localizeHref("/")}>{m["demo.footer_back"]()}</a>
    </div>
  </footer>
</div>

<style>
  .gallery-page {
    max-width: var(--max-width-gallery);
    margin: 0 auto;
    padding: clamp(1.5rem, 4vw, 3.5rem) clamp(1.25rem, 4vw, 3rem);
  }

  /* Header */
  .gallery-header {
    border-bottom: 1px solid var(--border-color);
    padding-bottom: var(--space-lg);
    margin-bottom: var(--space-xl);
  }

  .header-top {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1.5rem;
    margin-bottom: 1.5rem;
  }

  .catalog-tag {
    display: block;
    font-family: var(--font-mono);
    font-size: 0.75rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--accent-color);
    margin-bottom: 0.5rem;
  }

  h1 {
    font-size: clamp(1.85rem, 3.5vw, 2.75rem);
    font-weight: 400;
    line-height: 1.15;
    letter-spacing: -0.01em;
  }

  .header-controls {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .curatorial-note {
    max-width: 65ch;
    font-size: 1.0625rem;
    color: var(--muted-color);
    line-height: 1.65;
  }

  /* Exhibition Rooms */
  .exhibition-room {
    margin-bottom: var(--space-xl);
    padding-bottom: var(--space-xl);
    border-bottom: 1px solid var(--border-color);
  }

  .exhibition-room:last-child {
    border-bottom: none;
    margin-bottom: var(--space-lg);
  }

  .room-header {
    display: flex;
    align-items: baseline;
    gap: 1rem;
    margin-bottom: var(--space-lg);
    padding-bottom: 0.75rem;
    border-bottom: 1px solid var(--border-color);
  }

  .room-number {
    font-family: var(--font-mono);
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: var(--accent-color);
  }

  h2 {
    font-size: clamp(1.35rem, 2.2vw, 1.75rem);
    font-weight: 400;
    line-height: 1.25;
  }

  .featured-work {
    max-width: 860px;
    margin: 0 auto var(--space-xl);
  }

  .diptych-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: clamp(2rem, 5vw, 4rem);
    align-items: end;
    margin-bottom: var(--space-xl);
  }

  .compact-grid {
    margin-bottom: 0;
    align-items: start;
  }

  .variant-caption {
    font-family: var(--font-mono);
    font-size: 0.75rem;
    color: var(--muted-color);
    margin-bottom: 0.75rem;
    letter-spacing: 0.03em;
  }

  .variant-caption code,
  .specimen-label code {
    font-family: var(--font-mono);
    color: var(--text-color);
  }

  .video-installation {
    max-width: 680px;
    margin: 0 auto;
  }

  /* Buttons Showcase */
  .specimen-box {
    border: 1px solid var(--border-color);
    background-color: var(--surface-color);
    padding: clamp(1.5rem, 3vw, 2.5rem);
  }

  .button-row {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
    gap: 2rem;
    align-items: end;
  }

  .button-item {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.75rem;
  }

  .specimen-label {
    font-family: var(--font-mono);
    font-size: 0.75rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--muted-color);
  }

  /* Typography & Swatches */
  .type-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 2rem;
    margin-bottom: var(--space-lg);
  }

  .type-specimen {
    padding: 1.5rem;
    border: 1px solid var(--border-color);
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .type-specimen p {
    font-size: 1.25rem;
    line-height: 1.45;
    /* Long unbroken specimen strings (A–Z) must wrap instead of overflowing the card */
    overflow-wrap: anywhere;
  }

  .sample-blanca {
    font-weight: 400;
    font-style: normal;
  }

  .sample-blanca-italic {
    font-weight: 400;
    font-style: italic;
  }

  .sample-negra {
    font-weight: 700;
    font-style: normal;
  }

  .sample-negra-italic {
    font-weight: 700;
    font-style: italic;
  }

  .swatch-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: 1rem;
  }

  .swatch {
    padding: 1.25rem 1rem;
    border: 1px solid var(--border-color);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    min-height: 6.5rem;
    font-family: var(--font-mono);
    font-size: 0.75rem;
  }

  .swatch-bg {
    background-color: var(--bg-color);
    color: var(--text-color);
  }

  .swatch-surface {
    background-color: var(--surface-color);
    color: var(--text-color);
  }

  .swatch-text {
    background-color: var(--text-color);
    color: var(--bg-color);
  }

  .swatch-muted {
    background-color: var(--muted-color);
    color: var(--bg-color);
  }

  .swatch-accent {
    background-color: var(--accent-color);
    color: var(--bg-color);
  }

  .swatch-role {
    opacity: 0.85;
  }

  /* Footer */
  .gallery-footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    padding-top: 1.5rem;
    border-top: 1px solid var(--border-color);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--muted-color);
  }

  .footer-links {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 1rem 2rem;
  }

  .gallery-footer a {
    color: var(--text-color);
    text-decoration: underline;
    text-underline-offset: 4px;
  }

  .gallery-footer a:hover {
    color: var(--accent-color);
  }

  @media (max-width: 720px) {
    .diptych-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
