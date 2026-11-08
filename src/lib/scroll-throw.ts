import type { Attachment } from "svelte/attachments";

/**
 * Landing-page hero: scrolling throws the business card out the way it flew in and reveals the
 * framed painting beneath (see `.hero` in `src/routes/+page.svelte`).
 *
 * The motion is driven by `--hero-progress` (0 → 1 over the hero's sticky range). Where scroll-driven
 * animations are supported, CSS animates it (`animation-timeline: scroll(root)`, no script per
 * frame) and this attachment only handles focus. Elsewhere it sets `data-throw="js"` on the hero
 * and writes the progress on scroll.
 *
 * Keyboard focus landing on the thrown card (e.g. Shift+Tab from the gallery) scrolls back to the
 * top, so the card returns instead of being focused off-screen; focus landing on the (still hidden)
 * frame beneath it scrolls down until the frame is revealed.
 */
export function scrollThrow(): Attachment<HTMLElement> {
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
        // Tab from the card onto the frame beneath it: throw the card and reveal the frame
        const anchor = node.querySelector<HTMLElement>("#work");
        if (anchor && anchor.getBoundingClientRect().top > 1) anchor.scrollIntoView({ behavior });
      }
    }

    node.addEventListener("focusin", onFocusIn);

    if (CSS.supports("animation-timeline", "scroll()")) {
      return () => node.removeEventListener("focusin", onFocusIn);
    }

    let frame = 0;

    function update() {
      frame = 0;
      const rect = node.getBoundingClientRect();
      const range = rect.height - window.innerHeight;
      const progress = range > 0 ? Math.min(1, Math.max(0, -rect.top / range)) : 0;
      node.style.setProperty("--hero-progress", progress.toFixed(4));
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    node.dataset.throw = "js";
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });

    return () => {
      node.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
      delete node.dataset.throw;
      node.style.removeProperty("--hero-progress");
    };
  };
}
