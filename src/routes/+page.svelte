<script lang="ts">
  import { page } from "$app/state";
  import { m } from "$lib/paraglide/messages.js";
  import { baseLocale, getLocale, locales, type Locale } from "$lib/paraglide/runtime";
  import { LanguageSwitcher } from "$lib/components";
  import BusinessCard from "$lib/components/BusinessCard.svelte";
  import { localizedUrl, ogLocales } from "$lib/seo";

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
  <main>
    <!-- The name is printed on the back, which turns inert whenever the artwork is shown -->
    <h1 class="visually-hidden">{name}</h1>
    <BusinessCard />
  </main>

  <footer>
    <LanguageSwitcher />
  </footer>
</div>

<style>
  .landing {
    /* Block padding ×2 + gap + footer line; keeps the card within one screen */
    --card-reserved: 6.5rem;

    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-md);
    min-height: 100vh;
    min-height: 100svh;
    padding: var(--space-md) clamp(1rem, 4vw, 2rem);
    /* Tilted card edges must never cause sideways scrolling */
    overflow-x: clip;
  }

  main {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 100%;
  }

  footer {
    display: flex;
    justify-content: center;
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
