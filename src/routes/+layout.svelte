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
    --control-border-color-light: #87847b;
    --accent-color-light: #994d38;
    --wall-vignette-light: radial-gradient(
      ellipse at 50% 18%,
      rgba(255, 255, 255, 0.35) 0%,
      rgba(216, 211, 198, 0.22) 100%
    );
    /* Painted drywall: a fine orange-peel relief (noise as a height map, lit from the top left),
       mapped so flat paint is white and only the shading of the bumps darkens (multiply) */
    --wall-texture-light: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='d' x='0' y='0' width='100%25' height='100%25' color-interpolation-filters='sRGB'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.12' numOctaves='2' seed='2' stitchTiles='stitch'/%3E%3CfeDiffuseLighting surfaceScale='1' lighting-color='%23fff'%3E%3CfeDistantLight azimuth='235' elevation='60'/%3E%3C/feDiffuseLighting%3E%3CfeComponentTransfer%3E%3CfeFuncR type='linear' slope='3' intercept='-1.66'/%3E%3CfeFuncG type='linear' slope='3' intercept='-1.66'/%3E%3CfeFuncB type='linear' slope='3' intercept='-1.66'/%3E%3C/feComponentTransfer%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url%28%23d%29'/%3E%3C/svg%3E");
    --wall-grain-opacity-light: 0.06;
    --wall-grain-blend-light: multiply;
    /* Picture frame (GalleryFigure `pictureFrame`): moulding lit from above, mat, wall shadow */
    --frame-hi-light: #45413b;
    --frame-mid-light: #2c2a26;
    --frame-lo-light: #191816;
    --frame-shadow-light:
      0 1px 1px rgba(40, 32, 24, 0.14), 0 14px 26px -14px rgba(40, 32, 24, 0.45);
    /* Colour of the shadow a turnable frame casts on the wall (TurnableFrame `.turn-shadow`) */
    --frame-cast-light: rgba(40, 32, 24, 0.4);

    /* Dark Mode — Archival Charcoal */
    --bg-color-dark: #111110;
    --surface-color-dark: #1a1a18;
    --text-color-dark: #f0eee9;
    --muted-color-dark: #9e9c94;
    --border-color-dark: #2c2b28;
    --control-border-color-dark: #73716a;
    --accent-color-dark: #e07a5f;
    --wall-vignette-dark: radial-gradient(
      ellipse at 50% 18%,
      rgba(255, 250, 240, 0.03) 0%,
      rgba(0, 0, 0, 0.35) 100%
    );
    /* The same relief mapped the other way: flat paint is black, only the lit sides of the bumps
       lighten the charcoal (screen) */
    --wall-texture-dark: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='d' x='0' y='0' width='100%25' height='100%25' color-interpolation-filters='sRGB'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.12' numOctaves='2' seed='2' stitchTiles='stitch'/%3E%3CfeDiffuseLighting surfaceScale='1' lighting-color='%23fff'%3E%3CfeDistantLight azimuth='235' elevation='60'/%3E%3C/feDiffuseLighting%3E%3CfeComponentTransfer%3E%3CfeFuncR type='linear' slope='3' intercept='-2.48'/%3E%3CfeFuncG type='linear' slope='3' intercept='-2.48'/%3E%3CfeFuncB type='linear' slope='3' intercept='-2.48'/%3E%3C/feComponentTransfer%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url%28%23d%29'/%3E%3C/svg%3E");
    --wall-grain-opacity-dark: 0.06;
    --wall-grain-blend-dark: screen;
    --frame-hi-dark: #57534c;
    --frame-mid-dark: #3d3a35;
    --frame-lo-dark: #282622;
    --frame-shadow-dark: 0 1px 1px rgba(0, 0, 0, 0.55), 0 16px 30px -12px rgba(0, 0, 0, 0.9);
    --frame-cast-dark: rgba(0, 0, 0, 0.75);

    /* Active Tokens (Default Light + Fallback) */
    --bg-color: var(--bg-color-light);
    --surface-color: var(--surface-color-light);
    --text-color: var(--text-color-light);
    --muted-color: var(--muted-color-light);
    --border-color: var(--border-color-light);
    --control-border-color: var(--control-border-color-light);
    --accent-color: var(--accent-color-light);
    --wall-vignette: var(--wall-vignette-light);
    --wall-texture: var(--wall-texture-light);
    --wall-grain-opacity: var(--wall-grain-opacity-light);
    --wall-grain-blend: var(--wall-grain-blend-light);
    --frame-hi: var(--frame-hi-light);
    --frame-mid: var(--frame-mid-light);
    --frame-lo: var(--frame-lo-light);
    /* Passe-partout (and its cut edge): white in both themes, like a real mat */
    --mat-color: #fdfcf9;
    --mat-core: #e4dfd4;
    --frame-shadow: var(--frame-shadow-light);
    --frame-cast: var(--frame-cast-light);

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
      --control-border-color: var(--control-border-color-dark);
      --accent-color: var(--accent-color-dark);
      --wall-vignette: var(--wall-vignette-dark);
      --wall-texture: var(--wall-texture-dark);
      --wall-grain-opacity: var(--wall-grain-opacity-dark);
      --wall-grain-blend: var(--wall-grain-blend-dark);
      --frame-hi: var(--frame-hi-dark);
      --frame-mid: var(--frame-mid-dark);
      --frame-lo: var(--frame-lo-dark);
      --frame-shadow: var(--frame-shadow-dark);
      --frame-cast: var(--frame-cast-dark);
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
    --control-border-color: var(--control-border-color-dark);
    --accent-color: var(--accent-color-dark);
    --wall-vignette: var(--wall-vignette-dark);
    --wall-texture: var(--wall-texture-dark);
    --wall-grain-opacity: var(--wall-grain-opacity-dark);
    --wall-grain-blend: var(--wall-grain-blend-dark);
    --frame-hi: var(--frame-hi-dark);
    --frame-mid: var(--frame-mid-dark);
    --frame-lo: var(--frame-lo-dark);
    --frame-shadow: var(--frame-shadow-dark);
    --frame-cast: var(--frame-cast-dark);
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
    /* Keeps the last child's bottom margin inside the body, so the wall layer (inset 0) reaches the
       bottom of the page */
    display: flow-root;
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

  /* Painted drywall texture strictly behind page content. It scrolls with the page, so framed
     pictures stay nailed to their spot on the wall (the landing page swaps in its own, zooming
     layer). 420px tile: the scale the wall was approved at */
  :global(body::before) {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    pointer-events: none;
    background-image: var(--wall-texture);
    background-repeat: repeat;
    background-size: 420px 420px;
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
