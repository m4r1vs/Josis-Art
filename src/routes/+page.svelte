<script lang="ts">
  import { m } from "$lib/paraglide/messages.js";
</script>

<main class="wip-container">
  <span class="badge">Josi's Art</span>
  <h1>{m["wip.title"]()}</h1>
  <p>{m["wip.description"]()}</p>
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

  @media (max-width: 600px) {
    h1 {
      font-size: 2.25rem;
    }

    p {
      font-size: 1.1rem;
    }
  }
</style>
