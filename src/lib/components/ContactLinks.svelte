<script lang="ts">
  import { m } from "$lib/paraglide/messages.js";

  interface Props {
    variant?: "compact" | "full";
  }

  let { variant = "compact" }: Props = $props();

  const email = m["site.email"]();
  const instagramHandle = m["site.instagram_handle"]();
  const paypalHandle = m["site.paypal_handle"]();
</script>

<ul class="contact-links" class:compact={variant === "compact"} class:full={variant === "full"}>
  <li>
    <a href="mailto:{email}">
      {#if variant === "compact"}
        {m["card.email_label"]()}
      {:else}
        {email}
      {/if}
    </a>
  </li>
  <li>
    <a
      href="https://www.instagram.com/{instagramHandle}/"
      target="_blank"
      rel="noopener noreferrer"
    >
      {#if variant === "compact"}
        {m["card.instagram_label"]()}<span aria-hidden="true">&nbsp;↗</span>
      {:else}
        @{instagramHandle}<span aria-hidden="true">&nbsp;↗</span>
      {/if}
    </a>
  </li>
  <li>
    <a href="https://www.paypal.me/{paypalHandle}" target="_blank" rel="noopener noreferrer">
      {#if variant === "compact"}
        {m["card.paypal_label"]()}<span aria-hidden="true">&nbsp;↗</span>
      {:else}
        paypal.me/<wbr />{paypalHandle}<span aria-hidden="true">&nbsp;↗</span>
      {/if}
    </a>
  </li>
</ul>

<style>
  .contact-links {
    display: flex;
    align-items: baseline;
    list-style: none;
  }

  .contact-links.compact {
    flex-wrap: nowrap;
    gap: clamp(0.625rem, 2.5vw, 2rem);
  }

  .contact-links.full {
    flex-wrap: wrap;
    gap: 0.5rem 1.75rem;
  }

  a {
    pointer-events: auto;
    color: var(--muted-color);
    text-decoration: underline;
    text-decoration-color: var(--border-color);
    text-underline-offset: 4px;
    white-space: nowrap;
    transition:
      color 0.18s ease,
      text-decoration-color 0.18s ease;
  }

  .compact a {
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    padding-block: 0.25rem;
  }

  .full a {
    font-family: var(--font-mono);
    font-size: 0.8125rem;
    letter-spacing: 0.04em;
    color: var(--text-color);
    white-space: normal;
    overflow-wrap: anywhere;
  }

  a:hover {
    color: var(--text-color);
    text-decoration-color: currentColor;
  }

  .full a:hover {
    color: var(--accent-color);
    text-decoration-color: currentColor;
  }

  a:focus-visible {
    outline: 2px solid var(--accent-color);
    outline-offset: 3px;
    color: var(--text-color);
  }

  @media (prefers-reduced-motion: reduce) {
    a {
      transition: none;
    }
  }

  @media (forced-colors: active) {
    a {
      color: LinkText;
      text-decoration-color: LinkText;
    }

    a:focus-visible {
      outline-color: Highlight;
    }
  }
</style>
