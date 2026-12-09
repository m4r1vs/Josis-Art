import type { Attachment } from "svelte/attachments";

/**
 * Intro of the landing-page business card: flies in from the top artwork side up and, while
 * landing, makes one full 360° turn to the right, slowing down past the contact side.
 *
 * Driven by a unified JavaScript timeline (no `CSS.registerProperty` or `@property` dependency)
 * so every browser gets identical smooth motion in both the Three.js WebGL scene and the DOM
 * fallback. Runs once per page load, pauses while the tab is hidden, and eases smoothly to rest
 * on the first pointer, keyboard, or wheel interaction.
 */

let played = false;

/** Whether the intro should still play on this page load (always true during SSR) */
export const introPending = () => !played;

export interface CardIntroState {
  /** True while the intro or settle animation is actively running */
  active: boolean;
  /** Vertical fly-in offset fraction (1 = off top of viewport, 0 = resting) */
  dropProgress: number;
  /** Roll angle in degrees during fly-in (-7° → 0°) */
  rollDeg: number;
  /** Peek Y-rotation in degrees (0° → 360°) */
  peekDeg: number;
  /** Shadow gather opacity (0 → 1) */
  shadowOpacity: number;
}

export const cardIntroState: CardIntroState = {
  active: false,
  dropProgress: 0,
  rollDeg: 0,
  peekDeg: 0,
  shadowOpacity: 1
};

const listeners = new Set<() => void>();

export function onCardIntroUpdate(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function notify() {
  for (const cb of listeners) cb();
}

/** Cubic bezier easing helper (matches CSS cubic-bezier(x1, y1, x2, y2)) */
function cubicBezier(x1: number, y1: number, x2: number, y2: number, t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  // Newton-Raphson solve for parameter u where BezierX(u) = t
  let u = t;
  for (let i = 0; i < 6; i++) {
    const inv = 1 - u;
    const x = 3 * inv * inv * u * x1 + 3 * inv * u * u * x2 + u * u * u - t;
    const dx = 3 * inv * inv * x1 + 6 * inv * u * (x2 - x1) + 3 * u * u * (1 - x2);
    if (Math.abs(dx) < 1e-6) break;
    u = Math.min(1, Math.max(0, u - x / dx));
  }
  const inv = 1 - u;
  return 3 * inv * inv * u * y1 + 3 * inv * u * u * y2 + u * u * u;
}

const DROP_DELAY = 150;
const DROP_DURATION = 950;
const PEEK_DELAY = 600;
const PEEK_DURATION = 2800;
const TOTAL_DURATION = PEEK_DELAY + PEEK_DURATION;
const SETTLE_DURATION = 350;

function evaluateIntro(elapsedMs: number) {
  // Drop: 0.15s delay, 0.95s duration, cubic-bezier(0.16, 0.8, 0.24, 1)
  const dropT = Math.min(1, Math.max(0, (elapsedMs - DROP_DELAY) / DROP_DURATION));
  const dropEased = cubicBezier(0.16, 0.8, 0.24, 1, dropT);
  cardIntroState.dropProgress = 1 - dropEased;
  cardIntroState.rollDeg = -7 * (1 - dropEased);

  // Shadow gather: 0.15s delay, 0.95s duration, cubic-bezier(0.5, 0, 0.75, 0.6)
  cardIntroState.shadowOpacity = cubicBezier(0.5, 0, 0.75, 0.6, dropT);

  // Peek: 0.6s delay, 2.8s duration, 0° → 170° (40%) → 190° (60%) → 360° (100%)
  const peekT = Math.min(1, Math.max(0, (elapsedMs - PEEK_DELAY) / PEEK_DURATION));
  if (peekT <= 0) {
    cardIntroState.peekDeg = 0;
  } else if (peekT < 0.4) {
    const seg = peekT / 0.4;
    cardIntroState.peekDeg = 170 * cubicBezier(0.35, 0, 0.45, 0.87, seg);
  } else if (peekT < 0.6) {
    const seg = (peekT - 0.4) / 0.2;
    cardIntroState.peekDeg = 170 + 20 * seg;
  } else {
    const seg = (peekT - 0.6) / 0.4;
    cardIntroState.peekDeg = 190 + 170 * cubicBezier(0.55, 0.13, 0.65, 1, seg);
  }
}

export function cardIntro(): Attachment<HTMLElement> {
  return (node) => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (played || reducedMotion.matches) {
      cardIntroState.active = false;
      cardIntroState.dropProgress = 0;
      cardIntroState.rollDeg = 0;
      cardIntroState.peekDeg = 0;
      cardIntroState.shadowOpacity = 1;
      return;
    }
    played = true;

    let rafId = 0;
    let startTime = 0;
    let settling = false;
    let settleStart = 0;
    let fromDrop = 0;
    let fromRoll = 0;
    let fromPeek = 0;
    let toPeek = 0;
    let fromShadow = 1;

    function writeDomFallback() {
      // Only write inline CSS variables for the non-WebGL fallback; when WebGL is active
      // `.webgl-active` ignores these CSS transforms on `.card-stage`
      if (cardIntroState.active) {
        const yPx = -(window.innerHeight + node.offsetHeight) * cardIntroState.dropProgress;
        node.style.setProperty("--intro-y", `${yPx.toFixed(1)}px`);
        node.style.setProperty("--intro-roll", `${cardIntroState.rollDeg.toFixed(2)}deg`);
        node.style.setProperty("--hint-angle", `${cardIntroState.peekDeg.toFixed(2)}deg`);
        node.style.setProperty("--intro-shadow", cardIntroState.shadowOpacity.toFixed(3));
      } else {
        node.style.removeProperty("--intro-y");
        node.style.removeProperty("--intro-roll");
        node.style.setProperty("--hint-angle", "0deg");
        node.style.removeProperty("--intro-shadow");
      }
    }

    function finish() {
      rafId = 0;
      cardIntroState.active = false;
      cardIntroState.dropProgress = 0;
      cardIntroState.rollDeg = 0;
      cardIntroState.peekDeg = 0;
      cardIntroState.shadowOpacity = 1;
      writeDomFallback();
      cleanupListeners();
      notify();
    }

    function tick(now: number) {
      if (reducedMotion.matches) {
        finish();
        return;
      }

      if (settling) {
        const t = Math.min(1, (now - settleStart) / SETTLE_DURATION);
        const e = cubicBezier(0.2, 0.7, 0.2, 1, t);
        cardIntroState.dropProgress = fromDrop * (1 - e);
        cardIntroState.rollDeg = fromRoll * (1 - e);
        cardIntroState.peekDeg = fromPeek + (toPeek - fromPeek) * e;
        cardIntroState.shadowOpacity = fromShadow + (1 - fromShadow) * e;
        writeDomFallback();
        notify();
        if (t >= 1) {
          finish();
          return;
        }
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (!startTime) startTime = now;
      const elapsed = now - startTime;
      evaluateIntro(elapsed);
      writeDomFallback();
      notify();

      if (elapsed >= TOTAL_DURATION) {
        finish();
        return;
      }
      rafId = requestAnimationFrame(tick);
    }

    function begin() {
      if (rafId) cancelAnimationFrame(rafId);
      startTime = 0;
      settling = false;
      cardIntroState.active = true;
      evaluateIntro(0);
      writeDomFallback();
      notify();
      rafId = requestAnimationFrame(tick);
    }

    function settle() {
      if (!cardIntroState.active || settling) return;
      settling = true;
      settleStart = performance.now();
      fromDrop = cardIntroState.dropProgress;
      fromRoll = cardIntroState.rollDeg;
      fromPeek = cardIntroState.peekDeg;
      toPeek = fromPeek > 180 ? 360 : 0;
      fromShadow = cardIntroState.shadowOpacity;
      cleanupInteractionListeners();
      if (!rafId) rafId = requestAnimationFrame(tick);
    }

    function onVisibilityChange() {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (cardIntroState.active && !settling) {
        begin();
      }
    }

    function cleanupInteractionListeners() {
      window.removeEventListener("pointerdown", settle, true);
      window.removeEventListener("keydown", settle, true);
      window.removeEventListener("wheel", settle, true);
    }

    function cleanupListeners() {
      cleanupInteractionListeners();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    }

    window.addEventListener("pointerdown", settle, { capture: true, passive: true });
    window.addEventListener("keydown", settle, { capture: true, passive: true });
    window.addEventListener("wheel", settle, { capture: true, passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);

    if (!document.hidden) {
      begin();
    } else {
      cardIntroState.active = true;
      evaluateIntro(0);
      writeDomFallback();
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      cleanupListeners();
      cardIntroState.active = false;
      cardIntroState.dropProgress = 0;
      cardIntroState.rollDeg = 0;
      cardIntroState.peekDeg = 0;
      cardIntroState.shadowOpacity = 1;
      node.style.removeProperty("--intro-y");
      node.style.removeProperty("--intro-roll");
      node.style.removeProperty("--hint-angle");
      node.style.removeProperty("--intro-shadow");
    };
  };
}
