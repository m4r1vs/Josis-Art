import type { Attachment } from "svelte/attachments";

/**
 * Intro of the landing-page card: it flies in from the top artwork side up and, while landing,
 * makes one full turn to the right, slowing down past the contact side.
 *
 * The motion itself is a CSS animation on the stage (`.card-stage.intro` in BusinessCard), so it
 * starts with the first paint (no flash of the card at rest before hydration) and always ends on
 * its own, even without JavaScript. This attachment only:
 * - marks the intro as played, so client-side navigations back to `/` don't repeat it
 *   (render the `intro` class only while `introPending()`),
 * - eases the card to rest as soon as the visitor presses a pointer or key or turns the wheel
 *   (scrolling throws the card away, see scroll-throw.ts; it should not leave mid-turn),
 * - holds the intro while the tab is hidden and restarts it once it becomes visible,
 * - drops the turn where `@property` is unsupported (the angle would jump instead of turn).
 */

let played = false;

/** Whether the intro should still play on this page load (always true during SSR) */
export const introPending = () => !played;

/** Duration of the ease back to rest after an interaction */
const SETTLE = 350;

export function cardIntro(): Attachment<HTMLElement> {
  return (node) => {
    if (played || !node.classList.contains("intro")) return;
    played = true;

    // The stage's fly-in / turn and the shadow's fade-in (transitions are CSSTransition objects)
    const animations = node
      .getAnimations({ subtree: true })
      .filter((animation) => animation instanceof CSSAnimation);
    if (animations.length === 0) return; // Reduced motion: nothing is running

    const turn = animations.find((animation) =>
      (animation as CSSAnimation).animationName.endsWith("card-peek")
    );
    if (turn && !("registerProperty" in CSS)) turn.cancel();

    const onVisible = () => {
      if (document.hidden) return;
      document.removeEventListener("visibilitychange", onVisible);
      for (const animation of animations) {
        if (animation.playState === "idle") continue;
        animation.currentTime = 0;
        animation.play();
      }
    };
    if (document.hidden) {
      for (const animation of animations) animation.pause();
      document.addEventListener("visibilitychange", onVisible);
    }

    function settle() {
      cleanup();
      const running = animations.filter((animation) => animation.playState !== "idle");
      if (running.every((animation) => animation.playState === "finished")) return;

      // Ease from wherever the intro currently is instead of snapping. Canceled CSS animations
      // stay canceled until the animation name changes, so the intro never restarts
      const stage = getComputedStyle(node);
      const translate = stage.translate;
      const rotate = stage.rotate;
      const angle = parseFloat(stage.getPropertyValue("--hint-angle")) || 0;
      // Finish the turn forwards once past the contact side (360° looks like 0°)
      const rest = angle > 180 ? 360 : 0;
      const shadow = node.querySelector<HTMLElement>(".card-shadow");
      const shadowOpacity = shadow ? getComputedStyle(shadow).opacity : "1";

      for (const animation of running) animation.cancel();

      const timing = { duration: SETTLE, easing: "cubic-bezier(.2, .7, .2, 1)" };
      try {
        node.animate(
          [
            { translate, rotate, "--hint-angle": `${angle}deg` },
            { translate: "0px 0px", rotate: "0deg", "--hint-angle": `${rest}deg` }
          ],
          timing
        );
        shadow?.animate([{ opacity: shadowOpacity }, { opacity: 1 }], timing);
      } catch {
        // Ignore: the card simply rests in place
      }
    }

    function cleanup() {
      window.removeEventListener("pointerdown", settle, true);
      window.removeEventListener("keydown", settle, true);
      window.removeEventListener("wheel", settle, true);
      document.removeEventListener("visibilitychange", onVisible);
    }

    window.addEventListener("pointerdown", settle, { capture: true, passive: true });
    window.addEventListener("keydown", settle, { capture: true, passive: true });
    window.addEventListener("wheel", settle, { capture: true, passive: true });
    Promise.all(
      animations
        .filter((animation) => animation.playState !== "idle")
        .map((animation) => animation.finished)
    ).then(cleanup, () => {});

    return () => {
      cleanup();
      for (const animation of animations) animation.cancel();
    };
  };
}
