<script lang="ts">
  import { Button, GalleryImage, GalleryVideo } from "$lib/components";
  import art1 from "$lib/assets/art/art-1.jpeg?enhanced";
  import art2 from "$lib/assets/art/art-2.jpeg?enhanced";
  import art3 from "$lib/assets/art/art-3.jpeg?enhanced";
  import video1 from "$lib/assets/art/video-1.mp4";

  type ThemeMode = "system" | "light" | "dark";
  let themeMode = $state<ThemeMode>("system");

  function setTheme(mode: ThemeMode) {
    themeMode = mode;
    if (typeof document !== "undefined") {
      if (mode === "system") {
        document.documentElement.removeAttribute("data-theme");
      } else {
        document.documentElement.setAttribute("data-theme", mode);
      }
    }
  }
</script>

<svelte:head>
  <title>Design System &amp; Components — Josis Art</title>
</svelte:head>

<div class="gallery-page">
  <header class="gallery-header">
    <div class="header-top">
      <div class="identity">
        <span class="catalog-tag">Archive // Index 2000–2026</span>
        <h1>Josi's Art — Exhibition &amp; Design Language</h1>
      </div>

      <div class="header-controls" role="group" aria-label="Appearance controls">
        <Button
          secondary={themeMode !== "system"}
          onclick={() => setTheme("system")}
          aria-pressed={themeMode === "system"}
        >
          System
        </Button>
        <Button
          secondary={themeMode !== "light"}
          onclick={() => setTheme("light")}
          aria-pressed={themeMode === "light"}
        >
          Light
        </Button>
        <Button
          secondary={themeMode !== "dark"}
          onclick={() => setTheme("dark")}
          aria-pressed={themeMode === "dark"}
        >
          Dark
        </Button>
        <Button href="/" secondary>Index</Button>
      </div>
    </div>

    <p class="curatorial-note">
      An ultra-minimalist white-cube exhibition language inspired by early-2000s gallery archives.
      Set in <em>Reforma 1969</em>, structured with crisp 1px architectural hairlines, uncropped
      proportions, and authentic museum wall placards.
    </p>
  </header>

  <main class="gallery-main">
    <!-- Section I: Exhibition Works (GalleryImage) -->
    <section class="exhibition-room" aria-labelledby="room-1-heading">
      <div class="room-header">
        <span class="room-number">Room I</span>
        <h2 id="room-1-heading">GalleryImage Component</h2>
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
          <GalleryImage src={art2} alt="Lammsbräu" catalogNumber="Fig. 02" infoText="Lammsbräu" />
        </div>

        <div class="diptych-column">
          <GalleryImage
            src={art3}
            alt="Kleine Kreatur"
            catalogNumber="Fig. 03"
            infoText="Kleine Kreatur"
            framed
          />
        </div>
      </div>

      <!-- Minimal GalleryImage without infoText -->
      <div class="diptych-grid compact-grid">
        <div class="diptych-column">
          <p class="variant-caption">With <code>infoText</code> prop:</p>
          <GalleryImage src={art3} alt="Kleine Kreatur" infoText="Kleine Kreatur" />
        </div>

        <div class="diptych-column">
          <p class="variant-caption">Without <code>infoText</code> prop:</p>
          <GalleryImage src={art2} alt="Lammsbräu" />
        </div>
      </div>
    </section>

    <!-- Section II: Moving Image Installation (GalleryVideo) -->
    <section class="exhibition-room" aria-labelledby="room-2-heading">
      <div class="room-header">
        <span class="room-number">Room II</span>
        <h2 id="room-2-heading">GalleryVideo Component</h2>
      </div>

      <div class="video-installation">
        <GalleryVideo src={video1} catalogNumber="Fig. 04" infoText="Atelier" framed />
      </div>
    </section>

    <!-- Section III: Interactive Controls (Button) -->
    <section class="exhibition-room" aria-labelledby="room-3-heading">
      <div class="room-header">
        <span class="room-number">Room III</span>
        <h2 id="room-3-heading">Button Component</h2>
      </div>

      <div class="specimen-box">
        <div class="button-row">
          <div class="button-item">
            <span class="specimen-label">Primary</span>
            <Button>Inquire About Work</Button>
          </div>

          <div class="button-item">
            <span class="specimen-label">Secondary (<code>secondary</code> prop)</span>
            <Button secondary>Download Exhibition PDF</Button>
          </div>

          <div class="button-item">
            <span class="specimen-label">Anchor Link (<code>href</code> prop)</span>
            <Button
              href="https://www.instagram.com/josis.atelier/"
              target="_blank"
              rel="noopener noreferrer"
              secondary
            >
              Instagram Archive
            </Button>
          </div>

          <div class="button-item">
            <span class="specimen-label">Disabled</span>
            <Button disabled>Private Collection (Sold)</Button>
          </div>
        </div>
      </div>
    </section>

    <!-- Section IV: Typography & Color System -->
    <section class="exhibition-room" aria-labelledby="room-4-heading">
      <div class="room-header">
        <span class="room-number">Room IV</span>
        <h2 id="room-4-heading">Typography &amp; Surface Palette</h2>
      </div>

      <div class="type-grid">
        <div class="type-specimen">
          <span class="specimen-label">Reforma 1969 Blanca (400 Normal)</span>
          <p class="sample-blanca">
            Form, material, and quiet observation in the white cube. ABCDEFGHIJKLMNOPQRSTUVWXYZ
            0123456789
          </p>
        </div>

        <div class="type-specimen">
          <span class="specimen-label">Reforma 1969 Blanca Itálica (400 Italic)</span>
          <p class="sample-blanca-italic">
            Untitled (Study in Ocher and Ash), oil on raw linen, 120 × 95 cm.
          </p>
        </div>

        <div class="type-specimen">
          <span class="specimen-label">Reforma 1969 Negra (700 Bold)</span>
          <p class="sample-negra">Exhibition Retrospective — Autumn / Winter Collection</p>
        </div>

        <div class="type-specimen">
          <span class="specimen-label">Reforma 1969 Negra Itálica (700 Bold Italic)</span>
          <p class="sample-negra-italic">Josi's Atelier — Contemporary Works &amp; Objects</p>
        </div>
      </div>

      <div class="swatch-grid" aria-label="Color tokens">
        <div class="swatch swatch-bg">
          <span class="swatch-name">--bg-color</span>
          <span class="swatch-role">Gallery Wall</span>
        </div>
        <div class="swatch swatch-surface">
          <span class="swatch-name">--surface-color</span>
          <span class="swatch-role">Mat / Pedestal</span>
        </div>
        <div class="swatch swatch-text">
          <span class="swatch-name">--text-color</span>
          <span class="swatch-role">Primary Ink</span>
        </div>
        <div class="swatch swatch-muted">
          <span class="swatch-name">--muted-color</span>
          <span class="swatch-role">Placard Caption</span>
        </div>
        <div class="swatch swatch-accent">
          <span class="swatch-name">--accent-color</span>
          <span class="swatch-role">Terracotta / Ochre</span>
        </div>
      </div>
    </section>
  </main>

  <footer class="gallery-footer">
    <span>Josi's Art — Minimalist Portfolio System</span>
    <a href="/">Return to Front Page</a>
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
