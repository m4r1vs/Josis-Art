<script lang="ts">
  import { page } from "$app/state";
  import { m } from "$lib/paraglide/messages.js";
  import { getLocale, locales, localizeHref, type Locale } from "$lib/paraglide/runtime";

  // Autonyms: each language is named in itself, so they are intentionally not translated
  const languageNames: Record<Locale, string> = {
    en: "English",
    de: "Deutsch"
  };

  const currentLocale = getLocale();
</script>

<nav class="language-switcher" aria-label={m["nav.language"]()}>
  <ul>
    {#each locales as locale (locale)}
      <li>
        {#if locale === currentLocale}
          <span class="is-current" lang={locale} aria-current="true">{languageNames[locale]}</span>
        {:else}
          <!-- Full reload: messages and <html lang> are resolved per request, not reactively -->
          <a
            href={localizeHref(page.url.pathname + page.url.search, { locale })}
            hreflang={locale}
            lang={locale}
            data-sveltekit-reload
          >
            {languageNames[locale]}
          </a>
        {/if}
      </li>
    {/each}
  </ul>
</nav>

<style>
  ul {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.75rem;
    list-style: none;
    font-family: var(--font-mono);
    font-size: 0.75rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  li + li::before {
    /* Empty alt text keeps the decorative slash out of the accessible name */
    content: "/" / "";
    margin-right: 0.75rem;
    color: var(--muted-color);
  }

  .is-current {
    color: var(--text-color);
  }

  a {
    color: var(--muted-color);
    text-decoration: underline;
    text-underline-offset: 4px;
  }

  a:hover {
    color: var(--accent-color);
  }

  a:focus-visible {
    outline: 2px solid var(--accent-color);
    outline-offset: 3px;
  }

  @media (forced-colors: active) {
    li + li::before {
      color: CanvasText;
    }
  }
</style>
