<script lang="ts">
  import { m } from "$lib/paraglide/messages.js";
</script>

<main class="wip-container">
  <span class="badge">Josi's Art</span>
  <h1>{m["wip.title"]()}</h1>
  <p>{m["wip.description"]()}</p>
  <a href="https://www.instagram.com/josis.atelier/" target="_blank" rel="noopener noreferrer">
    Instagram
  </a>
</main>

<style>
  .wip-container {
    text-align: center;
    padding: 2rem;
    max-width: 600px;
  }

  .badge {
    display: inline-block;
    font-size: 0.875rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: var(--accent-color);
    margin-bottom: 1.5rem;
  }

  h1 {
    font-size: 3rem;
    font-weight: 700;
    letter-spacing: -0.02em;
    margin-bottom: 1rem;
    line-height: 1.1;
  }

  p {
    font-size: 1.25rem;
    color: var(--muted-color);
    line-height: 1.6;
  }

  a {
    display: inline-block;
    margin-top: 1.5rem;
    font-size: 1.125rem;
    font-weight: 500;
    color: var(--accent-color);
    text-decoration: underline;
    text-underline-offset: 4px;
    transition: opacity 0.2s ease;
  }

  a:hover {
    opacity: 0.8;
  }

  @media (max-width: 600px) {
    h1 {
      font-size: 2.25rem;
    }

    p {
      font-size: 1.1rem;
    }
  }
</style>
