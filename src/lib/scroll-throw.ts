import type { Attachment } from "svelte/attachments";

/**
 * Landing-page hero scroll timeline: tracks normalized scroll progress (0…1 over the first
 * screen of scrolling) consistently across all browsers without relying on
 * `@supports (animation-timeline: scroll())`.
 *
 * Feeds the progress to the Three.js WebGL camera & business card timeline (via callback) and
 * also drives a lightweight CSS custom-property fallback when WebGL is inactive.
 *
 * Keyboard focus landing on the thrown card (e.g. Shift+Tab from the gallery) scrolls back to the
 * top, so the card returns instead of being focused off-screen; focus landing on the frame
 * beneath it scrolls down until the frame is centred (`#work`).
 */

export interface ScrollThrowOptions {
  onProgress?: (progress: number) => void;
}

/** Cubic ease-in for the card throw (matches cubic-bezier(0.32, 0, 0.67, 0)) */
export function easeInCubic(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * c;
}

/** Sine ease-in-out for recede and camera approach (matches cubic-bezier(0.37, 0, 0.63, 1)) */
export function easeInOutSine(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return -(Math.cos(Math.PI * c) - 1) / 2;
}

export function scrollThrow(options: ScrollThrowOptions = {}): Attachment<HTMLElement> {
  return (node) => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function onFocusIn(event: FocusEvent) {
      const target = event.target as Element;
      // Pointer focus (pressing a link on a card that is half thrown) must not move the page
      // between pointerdown and click
      if (!target.matches(":focus-visible")) return;
      const behavior = reducedMotion.matches ? "auto" : "smooth";

      if (target.closest(".card-throw")) {
        if (window.scrollY > 0) window.scrollTo({ top: 0, behavior });
      } else if (target.closest(".hero-frame")) {
        // Tab from the card onto the frame beneath it: throw the card and bring up the frame
        const anchor = node.querySelector<HTMLElement>("#work");
        if (anchor && anchor.getBoundingClientRect().top > 1) anchor.scrollIntoView({ behavior });
      }
    }

    node.addEventListener("focusin", onFocusIn);

    let frame = 0;

    function update() {
      frame = 0;
      const vh = window.innerHeight || 1;
      const progress = reducedMotion.matches
        ? 0
        : Math.min(1, Math.max(0, -node.getBoundingClientRect().top / vh));

      options.onProgress?.(progress);

      // Update CSS fallback variables on `.card-throw` (used when WebGL is inactive)
      const cardThrowEl = node.querySelector<HTMLElement>(".card-throw");
      if (cardThrowEl) {
        if (reducedMotion.matches) {
          cardThrowEl.style.removeProperty("--throw-y");
          cardThrowEl.style.removeProperty("--throw-rotate");
          cardThrowEl.style.removeProperty("--throw-scale");
        } else {
          const throwT = easeInCubic(progress / 0.85);
          const recedeT = easeInOutSine(progress / 0.85);
          const yPx = -(vh * 0.5 + cardThrowEl.offsetHeight) * throwT;
          const rotDeg = -7 * throwT;
          const scale = 1 - 0.45 * recedeT;
          cardThrowEl.style.setProperty("--throw-y", `${yPx.toFixed(1)}px`);
          cardThrowEl.style.setProperty("--throw-rotate", `${rotDeg.toFixed(2)}deg`);
          cardThrowEl.style.setProperty("--throw-scale", scale.toFixed(4));
        }
      }
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    function onReducedMotionChange() {
      update();
    }

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    reducedMotion.addEventListener("change", onReducedMotionChange);

    return () => {
      node.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      reducedMotion.removeEventListener("change", onReducedMotionChange);
      cancelAnimationFrame(frame);
    };
  };
}
