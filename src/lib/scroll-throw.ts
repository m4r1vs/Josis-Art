import type { Attachment } from "svelte/attachments";

/** `animation-duration` of the paused `hero-*` animations without scroll timelines (ms) */
const SCRUB_DURATION = 1000;

/**
 * Landing-page hero: scrolling throws the business card out the way it flew in, while the framed
 * painting scrolls up beneath it (see `.hero` in `src/routes/+page.svelte`).
 *
 * The motion is a set of CSS animations named `hero-*`. Where scroll-driven animations are
 * supported, CSS links them to the first screen of scrolling (`animation-timeline: scroll(root)`,
 * no script per frame): the card throw plus the zoom of the wall and the first painting, and this
 * attachment only handles focus. Elsewhere only the throw exists, paused with a 1s duration, and
 * this attachment scrubs it (`currentTime`) on scroll.
 *
 * Keyboard focus landing on the thrown card (e.g. Shift+Tab from the gallery) scrolls back to the
 * top, so the card returns instead of being focused off-screen; focus landing on the frame
 * beneath it scrolls down until the frame is centred (`#work`).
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
        // Tab from the card onto the frame beneath it: throw the card and bring up the frame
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
      // The same range as the CSS timeline: the first screen of scrolling (the hero starts the page)
      const progress = Math.min(1, Math.max(0, -node.getBoundingClientRect().top / innerHeight));
      // Queried every time: the animations are recreated when their styles change (e.g. the
      // reduced-motion setting), and pseudo-element animations only show up on the document
      for (const animation of document.getAnimations()) {
        if (animation instanceof CSSAnimation && animation.animationName.startsWith("hero-")) {
          animation.currentTime = progress * SCRUB_DURATION;
        }
      }
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });

    return () => {
      node.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  };
}
