<script lang="ts">
  import { m } from "$lib/paraglide/messages.js";

  let { children } = $props();
</script>

<svelte:head>
  <title>{m["site.name"]()}</title>
</svelte:head>

{@render children()}

<style>
  @font-face {
    font-family: "Reforma1969";
    src: url("$lib/assets/fonts/Reforma1969/Reforma1969-Blanca.woff2") format("woff2");
    font-weight: 400;
    font-style: normal;
    font-display: swap;
  }

  @font-face {
    font-family: "Reforma1969";
    src: url("$lib/assets/fonts/Reforma1969/Reforma1969-BlancaItalica.woff2") format("woff2");
    font-weight: 400;
    font-style: italic;
    font-display: swap;
  }

  @font-face {
    font-family: "Reforma1969";
    src: url("$lib/assets/fonts/Reforma1969/Reforma1969-Negra.woff2") format("woff2");
    font-weight: 700;
    font-style: normal;
    font-display: swap;
  }

  @font-face {
    font-family: "Reforma1969";
    src: url("$lib/assets/fonts/Reforma1969/Reforma1969-NegraItalica.woff2") format("woff2");
    font-weight: 700;
    font-style: italic;
    font-display: swap;
  }

  :global(:root) {
    color-scheme: light dark;

    /* Light Mode — Museum Alabaster */
    --bg-color-light: #faf9f6;
    --surface-color-light: #f2f0ea;
    --text-color-light: #161615;
    --muted-color-light: #666560;
    --border-color-light: #dcd9d0;
    --accent-color-light: #994d38;
    --wall-vignette-light: radial-gradient(
      ellipse at 50% 18%,
      rgba(255, 255, 255, 0.35) 0%,
      rgba(216, 211, 198, 0.22) 100%
    );
    --wall-grain-opacity-light: 0.04;
    --wall-grain-blend-light: multiply;
    /* Picture frame (GalleryFigure `pictureFrame`): moulding lit from above, mat, wall shadow */
    --frame-hi-light: #45413b;
    --frame-mid-light: #2c2a26;
    --frame-lo-light: #191816;
    --mat-color-light: #fdfcf9;
    --mat-core-light: #e4dfd4;
    --frame-shadow-light:
      0 1px 1px rgba(40, 32, 24, 0.14), 0 14px 26px -14px rgba(40, 32, 24, 0.45);

    /* Dark Mode — Archival Charcoal */
    --bg-color-dark: #111110;
    --surface-color-dark: #1a1a18;
    --text-color-dark: #f0eee9;
    --muted-color-dark: #9e9c94;
    --border-color-dark: #2c2b28;
    --accent-color-dark: #e07a5f;
    --wall-vignette-dark: radial-gradient(
      ellipse at 50% 18%,
      rgba(255, 250, 240, 0.03) 0%,
      rgba(0, 0, 0, 0.35) 100%
    );
    --wall-grain-opacity-dark: 0.035;
    --wall-grain-blend-dark: screen;
    --frame-hi-dark: #57534c;
    --frame-mid-dark: #3d3a35;
    --frame-lo-dark: #282622;
    --mat-color-dark: #262522;
    --mat-core-dark: #4a4741;
    --frame-shadow-dark: 0 1px 1px rgba(0, 0, 0, 0.55), 0 16px 30px -12px rgba(0, 0, 0, 0.9);

    /* Active Tokens (Default Light + Fallback) */
    --bg-color: var(--bg-color-light);
    --surface-color: var(--surface-color-light);
    --text-color: var(--text-color-light);
    --muted-color: var(--muted-color-light);
    --border-color: var(--border-color-light);
    --accent-color: var(--accent-color-light);
    --wall-vignette: var(--wall-vignette-light);
    --wall-grain-opacity: var(--wall-grain-opacity-light);
    --wall-grain-blend: var(--wall-grain-blend-light);
    --frame-hi: var(--frame-hi-light);
    --frame-mid: var(--frame-mid-light);
    --frame-lo: var(--frame-lo-light);
    --mat-color: var(--mat-color-light);
    --mat-core: var(--mat-core-light);
    --frame-shadow: var(--frame-shadow-light);

    /* Subtle Fine Plaster / Cotton Rag SVG Texture */
    --wall-texture: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='w'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23w)'/%3E%3C/svg%3E");

    /* Typography */
    --font-serif: "Reforma1969", Georgia, "Times New Roman", Times, serif;
    --font-mono: ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace;
    --font-family: var(--font-serif);

    /* Spacing & Layout */
    --space-xs: 0.375rem;
    --space-sm: 0.75rem;
    --space-md: 1.5rem;
    --space-lg: 3rem;
    --space-xl: 5rem;
    --max-width-gallery: 1120px;

    accent-color: var(--accent-color);
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme="light"])) {
      --bg-color: var(--bg-color-dark);
      --surface-color: var(--surface-color-dark);
      --text-color: var(--text-color-dark);
      --muted-color: var(--muted-color-dark);
      --border-color: var(--border-color-dark);
      --accent-color: var(--accent-color-dark);
      --wall-vignette: var(--wall-vignette-dark);
      --wall-grain-opacity: var(--wall-grain-opacity-dark);
      --wall-grain-blend: var(--wall-grain-blend-dark);
      --frame-hi: var(--frame-hi-dark);
      --frame-mid: var(--frame-mid-dark);
      --frame-lo: var(--frame-lo-dark);
      --mat-color: var(--mat-color-dark);
      --mat-core: var(--mat-core-dark);
      --frame-shadow: var(--frame-shadow-dark);
    }
  }

  /* Light tokens are the :root defaults and the dark media rule skips [data-theme="light"],
     so forcing light only needs to pin the UA color scheme */
  :global(:root[data-theme="light"]) {
    color-scheme: light;
  }

  :global(:root[data-theme="dark"]) {
    color-scheme: dark;
    --bg-color: var(--bg-color-dark);
    --surface-color: var(--surface-color-dark);
    --text-color: var(--text-color-dark);
    --muted-color: var(--muted-color-dark);
    --border-color: var(--border-color-dark);
    --accent-color: var(--accent-color-dark);
    --wall-vignette: var(--wall-vignette-dark);
    --wall-grain-opacity: var(--wall-grain-opacity-dark);
    --wall-grain-blend: var(--wall-grain-blend-dark);
    --frame-hi: var(--frame-hi-dark);
    --frame-mid: var(--frame-mid-dark);
    --frame-lo: var(--frame-lo-dark);
    --mat-color: var(--mat-color-dark);
    --mat-core: var(--mat-core-dark);
    --frame-shadow: var(--frame-shadow-dark);
  }

  :global(*),
  :global(*::before),
  :global(*::after) {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  :global(html) {
    background-color: var(--bg-color);
    color: var(--text-color);
  }

  :global(body) {
    position: relative;
    isolation: isolate;
    background-color: var(--bg-color);
    color: var(--text-color);
    font-family: var(--font-family);
    font-weight: 400;
    line-height: 1.6;
    /* 100vh is the toolbar-collapsed viewport on iOS, which makes every page scroll slightly */
    min-height: 100vh;
    min-height: 100svh;
    text-rendering: optimizeLegibility;
    -webkit-font-smoothing: antialiased;
    transition:
      background-color 0.2s ease,
      color 0.2s ease;
  }

  /* Subtle plastered gallery wall grain strictly behind page content */
  :global(body::before) {
    content: "";
    position: fixed;
    inset: 0;
    z-index: -1;
    pointer-events: none;
    background-image: var(--wall-texture);
    background-repeat: repeat;
    background-size: 240px 240px;
    opacity: var(--wall-grain-opacity);
    mix-blend-mode: var(--wall-grain-blend);
  }

  /* Viewport-fixed wall vignette beneath the grain. A fixed layer is composited once,
     unlike background-attachment: fixed, which forces a full repaint on every scroll */
  :global(body::after) {
    content: "";
    position: fixed;
    inset: 0;
    z-index: -2;
    pointer-events: none;
    background-image: var(--wall-vignette);
  }

  :global(::selection) {
    background-color: var(--accent-color);
    color: var(--bg-color);
  }
</style>
