<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLAnchorAttributes, HTMLButtonAttributes } from "svelte/elements";

  type BaseProps = {
    /** Renders the secondary (minimal architectural border) variant when true */
    secondary?: boolean;
    /** Button label / content */
    children: Snippet;
    /** Bindable reference to the rendered `<button>` / `<a>` element (e.g. for focus management) */
    ref?: HTMLButtonElement | HTMLAnchorElement;
  };

  type ButtonElementProps = BaseProps &
    HTMLButtonAttributes & {
      href?: undefined;
    };

  type AnchorElementProps = BaseProps &
    Omit<HTMLAnchorAttributes, "type"> & {
      href: string;
      type?: undefined;
      disabled?: boolean;
    };

  type Props = ButtonElementProps | AnchorElementProps;

  let {
    secondary = false,
    href,
    type = "button",
    disabled = false,
    class: className,
    children,
    ref = $bindable(),
    ...rest
  }: Props = $props();

  // The ↗ indicator marks links that leave the site or open a new tab
  let isExternal = $derived(
    href !== undefined &&
      (/^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(href) || ("target" in rest && rest.target === "_blank"))
  );
</script>

{#if href !== undefined}
  <!-- A disabled link drops its href so it cannot be activated by keyboard or assistive tech -->
  <a
    bind:this={ref}
    href={disabled ? undefined : href}
    role={disabled ? "link" : undefined}
    class={["gallery-button", className]}
    class:is-secondary={secondary}
    class:is-disabled={disabled}
    aria-disabled={disabled ? "true" : undefined}
    {...rest as Omit<HTMLAnchorAttributes, "type" | "class">}
  >
    <span class="button-label">{@render children()}</span>
    {#if isExternal}
      <svg
        class="button-arrow"
        viewBox="0 0 12 12"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M2.5 9.5L9.5 2.5M9.5 2.5H4M9.5 2.5V8"
          stroke="currentColor"
          stroke-width="1.25"
          stroke-linecap="square"
        />
      </svg>
    {/if}
  </a>
{:else}
  <button
    bind:this={ref}
    {type}
    {disabled}
    class={["gallery-button", className]}
    class:is-secondary={secondary}
    {...rest as Omit<HTMLButtonAttributes, "class">}
  >
    <span class="button-label">{@render children()}</span>
  </button>
{/if}

<style>
  .gallery-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    min-height: 2.625rem;
    padding: 0.5rem 1.25rem;
    font-family: var(--font-serif);
    font-size: 0.9375rem;
    font-weight: 400;
    letter-spacing: 0.03em;
    line-height: 1;
    text-decoration: none;
    white-space: nowrap;
    cursor: pointer;
    user-select: none;
    border-radius: 0;
    border: 1px solid var(--text-color);
    background-color: var(--text-color);
    color: var(--bg-color);
    transition:
      background-color 0.18s ease,
      color 0.18s ease,
      border-color 0.18s ease,
      opacity 0.18s ease;
  }

  .button-label {
    display: inline-block;
    line-height: 1;
  }

  .button-arrow {
    display: block;
    width: 0.75em;
    height: 0.75em;
    flex-shrink: 0;
    /* Optical vertical centering to match Reforma 1969 cap-height */
    transform: translateY(-0.06em);
  }

  .gallery-button:hover:not(:disabled):not(.is-disabled) {
    background-color: var(--accent-color);
    border-color: var(--accent-color);
    color: var(--bg-color);
  }

  .gallery-button:active:not(:disabled):not(.is-disabled) {
    opacity: 0.88;
  }

  /* Secondary Variant — 2000s Gallery Hairline Frame */
  .gallery-button.is-secondary {
    background-color: transparent;
    color: var(--text-color);
    border-color: var(--control-border-color, var(--muted-color));
  }

  .gallery-button.is-secondary:hover:not(:disabled):not(.is-disabled) {
    background-color: var(--surface-color);
    border-color: var(--text-color);
    color: var(--text-color);
  }

  /* Focus State — 3:1+ Non-Text Contrast */
  .gallery-button:focus-visible {
    outline: 2px solid var(--accent-color);
    outline-offset: 3px;
  }

  /* Disabled State */
  .gallery-button:disabled,
  .gallery-button.is-disabled {
    opacity: 0.42;
    cursor: not-allowed;
    pointer-events: none;
  }

  @media (forced-colors: active) {
    .gallery-button {
      border: 1px solid ButtonText;
      background-color: ButtonFace;
      color: ButtonText;
    }

    .gallery-button:focus-visible {
      outline: 2px solid Highlight;
    }
  }
</style>
