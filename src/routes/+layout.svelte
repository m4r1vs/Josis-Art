<script lang="ts">
  let { children } = $props();
</script>

<svelte:head>
  <title>Josis Art</title>
</svelte:head>

{@render children()}

<style>
  :global(:root) {
    --bg-color: #faf9f6;
    --text-color: #1a1a1a;
    --muted-color: #71717a;
    --accent-color: #994d38;
    --font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }

  @media (prefers-color-scheme: dark) {
    :global(:root) {
      --bg-color: #121212;
      --text-color: #f4f4f5;
      --muted-color: #a1a1aa;
      --accent-color: #e07a5f;
    }
  }

  :global(*) {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  :global(body) {
    background-color: var(--bg-color);
    color: var(--text-color);
    font-family: var(--font-family);
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    text-rendering: optimizeLegibility;
    -webkit-font-smoothing: antialiased;
  }
</style>
