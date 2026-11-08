import type { Attachment } from "svelte/attachments";

/**
 * Once per page load, the card "almost flips itself" to show that it can be turned over.
 *
 * Animates the registered custom property `--hint-angle` on the node (the card stage); the card
 * and its shadow add it to their flip angle. Skipped under reduced motion, without
 * `@property` support, or once the visitor has interacted (pointer / key) or flipped the card.
 * Works from either starting face: it only checks that the card hasn't been turned since.
 */
export type FlipHintOptions = {
  /** Plain getter (not reactive) for the number of turns made so far */
  getTurns: () => number;
};

/** Peak angle of the first swing: enough to hint at "it turns", without looking like a flip */
const PEAK = 40;
const DURATION = 1700;
/** Pause after the artwork is ready before the hint starts */
const DELAY = 700;
/** Don't wait for the artwork longer than this */
const IMAGE_TIMEOUT = 1500;

const keyframes: Keyframe[] = [
  { offset: 0, "--hint-angle": "0deg", easing: "cubic-bezier(.33, 0, .2, 1)" },
  { offset: 0.25, "--hint-angle": `${PEAK}deg`, easing: "cubic-bezier(.5, 0, .6, 1)" },
  { offset: 0.45, "--hint-angle": "-4deg", easing: "ease-out" },
  { offset: 0.55, "--hint-angle": "0deg" },
  { offset: 0.72, "--hint-angle": `${Math.round(PEAK * 0.3)}deg` },
  { offset: 0.88, "--hint-angle": "-2deg" },
  { offset: 1, "--hint-angle": "0deg" }
];

let played = false;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function flipHint({ getTurns }: FlipHintOptions): Attachment<HTMLElement> {
  return (node) => {
    let interacted = false;
    let destroyed = false;
    let animation: Animation | undefined;
    const initialTurns = getTurns();

    function onInteract() {
      interacted = true;
      window.removeEventListener("pointerdown", onInteract, true);
      window.removeEventListener("keydown", onInteract, true);
      if (!animation || animation.playState !== "running") return;
      // Ease back from wherever the swing currently is instead of snapping
      const current = getComputedStyle(node).getPropertyValue("--hint-angle") || "0deg";
      animation.cancel();
      try {
        node.animate([{ "--hint-angle": current }, { "--hint-angle": "0deg" }], {
          duration: 200,
          easing: "ease-out"
        });
      } catch {
        // Ignore: the card simply rests at 0deg
      }
    }

    window.addEventListener("pointerdown", onInteract, { capture: true, passive: true });
    window.addEventListener("keydown", onInteract, { capture: true, passive: true });

    const shouldSkip = () =>
      played ||
      destroyed ||
      interacted ||
      getTurns() !== initialTurns ||
      !("registerProperty" in CSS) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    async function run() {
      if (shouldSkip()) return;

      // Wait until the artwork is decoded so the hint doesn't swing an empty face
      const image = node.querySelector<HTMLImageElement>(".front img");
      if (image) {
        await Promise.race([image.decode().catch(() => {}), wait(IMAGE_TIMEOUT)]);
      }

      if (document.hidden) {
        await new Promise<void>((resolve) => {
          const onVisible = () => {
            if (document.hidden) return;
            document.removeEventListener("visibilitychange", onVisible);
            resolve();
          };
          document.addEventListener("visibilitychange", onVisible);
        });
      }

      await wait(DELAY);
      if (shouldSkip()) return;

      played = true;
      try {
        animation = node.animate(keyframes, { duration: DURATION });
      } catch {
        // Custom-property animation unsupported: no hint
      }
    }

    run();

    return () => {
      destroyed = true;
      window.removeEventListener("pointerdown", onInteract, true);
      window.removeEventListener("keydown", onInteract, true);
      animation?.cancel();
    };
  };
}
