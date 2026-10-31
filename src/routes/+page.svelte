<script lang="ts">
  import { m } from "$lib/paraglide/messages.js";
  import { Button } from "$lib/components";
</script>

<div class="wip-viewport">
  <main class="wip-container">
    <span class="badge">Josi's Art</span>
    <h1>{m["wip.title"]()}</h1>
    <p>{m["wip.description"]()}</p>

    <div class="actions">
      <Button
        href="https://www.instagram.com/josis.atelier/"
        target="_blank"
        rel="noopener noreferrer"
      >
        Instagram
      </Button>
    </div>
  </main>
</div>

<style>
  .wip-viewport {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    padding: 2rem;
  }

  .wip-container {
    text-align: center;
    padding: clamp(2rem, 5vw, 3.5rem);
    max-width: 560px;
    width: 100%;
    border: 1px solid var(--border-color);
  }

  .badge {
    display: inline-block;
    font-family: var(--font-mono);
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: var(--accent-color);
    margin-bottom: 1.5rem;
  }

  h1 {
    font-family: var(--font-serif);
    font-size: clamp(2.25rem, 5vw, 3.25rem);
    font-weight: 400;
    letter-spacing: -0.01em;
    margin-bottom: 1rem;
    line-height: 1.12;
  }

  p {
    font-size: 1.125rem;
    color: var(--muted-color);
    line-height: 1.6;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.75rem;
    margin-top: 2rem;
    padding-top: 1.5rem;
    border-top: 1px solid var(--border-color);
  }
</style>
