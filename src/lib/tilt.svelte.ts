import { untrack } from "svelte";
import type { Attachment } from "svelte/attachments";

/**
 * 3D tilt driven by device orientation, falling back to the pointer (mouse/pen hover, or touch
 * while a finger is down on the element).
 *
 * The attachment only writes CSS custom properties onto its node; all visuals live in CSS:
 * - `--tilt-x` / `--tilt-y`: rotation in degrees, for `rotateX()` / `rotateY()`
 * - `--tilt-nx` / `--tilt-ny`: normalised direction (-1…1, right / down positive), e.g. for
 *   moving a shadow or sheen
 */

type Permission = "not-required" | "prompt" | "granted" | "denied";

/**
 * iOS (13+) only delivers orientation readings after `requestOrientationPermission()` was
 * called from a user gesture. `"prompt"` means a button offering that should be shown.
 * Stays `"not-required"` during SSR, so rendering depends on it only after hydration.
 */
export const motion = $state<{ permission: Permission }>({ permission: "not-required" });

/** `requestPermission` is iOS-only and missing from the TS DOM types */
type OrientationEventStatic = { requestPermission?: () => Promise<PermissionState> };

function orientationEventStatic(): OrientationEventStatic | undefined {
  return typeof DeviceOrientationEvent === "undefined"
    ? undefined
    : (DeviceOrientationEvent as unknown as OrientationEventStatic);
}

/** Set once any valid orientation reading arrived (i.e. permission is effectively granted) */
let hasReading = false;

/** Must be called synchronously inside a click/tap handler (iOS requires a user gesture) */
export async function requestOrientationPermission(): Promise<void> {
  const ctor = orientationEventStatic();
  if (typeof ctor?.requestPermission !== "function") {
    motion.permission = "not-required";
    return;
  }
  try {
    // Called before the first `await`, so it still runs within the user gesture
    const result = await ctor.requestPermission();
    motion.permission = result === "granted" ? "granted" : "denied";
  } catch {
    motion.permission = "denied";
  }
}

/** Maximum card rotation in degrees */
const MAX_TILT = 10;
/** Device rotation (degrees away from neutral) that maps to the maximum tilt */
const INPUT_RANGE = 25;
/** Time constant (s) of the neutral-position average: holding a new angle re-centres in ~2 s */
const NEUTRAL_TAU = 1;
/** Orientation targets closer than this to the current one are ignored (sensor noise / drift) */
const DEAD_ZONE = 0.3 / MAX_TILT;
/** Time constant (s) of the easing from the current tilt towards the target */
const EASE_TAU = 0.12;
/** The animation loop stops once the remaining distance is below this */
const SETTLE = 0.05 / MAX_TILT;
/** Beyond this |angle| the other axis becomes unstable (gimbal lock), so it is faded out */
const GIMBAL_START = 70;
const GIMBAL_END = 85;

const clamp = (value: number, min = -1, max = 1) => Math.min(max, Math.max(min, value));

/** Wraps an angle difference into [-180, 180) */
const wrap180 = (angle: number) => ((((angle + 180) % 360) + 360) % 360) - 180;

/** Weight 1 below GIMBAL_START, fading to 0 at GIMBAL_END */
const gimbalWeight = (angle: number) =>
  clamp((GIMBAL_END - Math.abs(angle)) / (GIMBAL_END - GIMBAL_START), 0, 1);

function screenAngle(): number {
  const angle =
    screen.orientation?.angle ??
    // iOS < 16.4 has no Screen Orientation API
    (window as unknown as { orientation?: number }).orientation ??
    0;
  return ((angle % 360) + 360) % 360;
}

export function tilt(): Attachment<HTMLElement> {
  return (node) => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    // Normalised tilt state: x = right, y = down, both -1…1
    const current = { x: 0, y: 0 };
    const target = { x: 0, y: 0 };
    let frame = 0;
    let lastFrameTime = 0;

    let orientationActive = false;
    let neutral: { beta: number; gamma: number } | undefined;
    let lastReadingTime = 0;

    let touchId: number | undefined;
    let center: { x: number; y: number } | undefined;

    function write() {
      node.style.setProperty("--tilt-x", `${(-current.y * MAX_TILT).toFixed(3)}deg`);
      node.style.setProperty("--tilt-y", `${(current.x * MAX_TILT).toFixed(3)}deg`);
      node.style.setProperty("--tilt-nx", current.x.toFixed(4));
      node.style.setProperty("--tilt-ny", current.y.toFixed(4));
    }

    function step(time: number) {
      const dt = lastFrameTime ? Math.min((time - lastFrameTime) / 1000, 0.1) : 1 / 60;
      lastFrameTime = time;
      const k = 1 - Math.exp(-dt / EASE_TAU);
      current.x += (target.x - current.x) * k;
      current.y += (target.y - current.y) * k;

      if (Math.abs(target.x - current.x) < SETTLE && Math.abs(target.y - current.y) < SETTLE) {
        current.x = target.x;
        current.y = target.y;
        write();
        frame = 0;
        return;
      }
      write();
      frame = requestAnimationFrame(step);
    }

    function setTarget(x: number, y: number) {
      target.x = clamp(x);
      target.y = clamp(y);
      if (!frame) {
        lastFrameTime = 0;
        frame = requestAnimationFrame(step);
      }
    }

    function cardCenter() {
      // Cached: the tilt transform does not move the centre; refreshed on resize/scroll
      if (!center) {
        const rect = node.getBoundingClientRect();
        center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      }
      return center;
    }

    const invalidateCenter = () => {
      center = undefined;
    };

    // --- Mouse / pen: the whole viewport steers the card ---------------------------------------

    function onWindowPointerMove(event: PointerEvent) {
      if (orientationActive || event.pointerType === "touch") return;
      const { x, y } = cardCenter();
      setTarget(
        (event.clientX - x) / (window.innerWidth / 2),
        (event.clientY - y) / (window.innerHeight / 2)
      );
    }

    function onPointerExit(event: PointerEvent) {
      if (orientationActive || event.pointerType === "touch") return;
      setTarget(0, 0);
    }

    function onBlur() {
      if (orientationActive) return;
      touchId = undefined;
      setTarget(0, 0);
    }

    // --- Touch fallback: tilt towards the finger while it is down on the card -------------------

    function touchTarget(event: PointerEvent) {
      const rect = node.getBoundingClientRect();
      setTarget(
        (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2),
        (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2)
      );
    }

    function onTouchDown(event: PointerEvent) {
      if (orientationActive || event.pointerType !== "touch" || touchId !== undefined) return;
      touchId = event.pointerId;
      touchTarget(event);
    }

    function onTouchMove(event: PointerEvent) {
      if (orientationActive || event.pointerId !== touchId) return;
      touchTarget(event);
    }

    function onTouchEnd(event: PointerEvent) {
      if (event.pointerId !== touchId) return;
      touchId = undefined;
      if (!orientationActive) setTarget(0, 0);
    }

    // --- Device orientation ---------------------------------------------------------------------

    function onOrientation(event: DeviceOrientationEvent) {
      // Desktop Chrome fires a single event with null values when there is no sensor
      if (event.beta === null || event.gamma === null) return;
      const { beta, gamma } = event;

      hasReading = true;
      if (motion.permission === "prompt") motion.permission = "granted";
      if (!orientationActive) {
        orientationActive = true;
        touchId = undefined;
      }

      const dt = lastReadingTime ? clamp((event.timeStamp - lastReadingTime) / 1000, 0, 0.1) : 0;
      lastReadingTime = event.timeStamp;

      if (!neutral) {
        neutral = { beta, gamma };
      } else {
        // Wrapped deltas, so beta crossing ±180° does not snap
        const alpha = 1 - Math.exp(-dt / NEUTRAL_TAU);
        neutral.beta = wrap180(neutral.beta + alpha * wrap180(beta - neutral.beta));
        neutral.gamma = wrap180(neutral.gamma + alpha * wrap180(gamma - neutral.gamma));
      }

      // Each axis turns unstable when the other approaches ±90°, so fade it out there
      const dBeta =
        clamp(wrap180(beta - neutral.beta), -INPUT_RANGE, INPUT_RANGE) * gimbalWeight(gamma);
      const dGamma =
        clamp(wrap180(gamma - neutral.gamma), -INPUT_RANGE, INPUT_RANGE) * gimbalWeight(beta);

      // Device axes → screen axes: rotation about the screen's horizontal (sx) / vertical (sy)
      let sx: number;
      let sy: number;
      switch (screenAngle()) {
        case 90:
          [sx, sy] = [-dGamma, dBeta];
          break;
        case 180:
          [sx, sy] = [-dBeta, -dGamma];
          break;
        case 270:
          [sx, sy] = [dGamma, -dBeta];
          break;
        default:
          [sx, sy] = [dBeta, dGamma];
      }

      // The card counter-rotates, as if it stayed put while the phone moves around it
      let x = clamp(-sy / INPUT_RANGE);
      let y = clamp(-sx / INPUT_RANGE);
      // Settle exactly flat near neutral instead of resting up to one dead zone off
      if (Math.abs(x) < DEAD_ZONE && Math.abs(y) < DEAD_ZONE) x = y = 0;
      if (Math.abs(x - target.x) > DEAD_ZONE || Math.abs(y - target.y) > DEAD_ZONE) {
        setTarget(x, y);
      }
    }

    // --- Lifecycle ------------------------------------------------------------------------------

    let active = false;

    function start() {
      if (active) return;
      active = true;

      // Desktop Chrome also exposes `requestPermission`, so only offer it where a motion sensor
      // is likely (phones/tablets); Android delivers readings anyway and flips this to "granted"
      if (
        typeof orientationEventStatic()?.requestPermission === "function" &&
        window.matchMedia("(any-pointer: coarse)").matches &&
        !hasReading &&
        motion.permission === "not-required"
      ) {
        motion.permission = "prompt";
      }

      // Listening before permission is granted is fine: readings start flowing once it is
      window.addEventListener("deviceorientation", onOrientation);
      window.addEventListener("pointermove", onWindowPointerMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onPointerExit);
      window.addEventListener("blur", onBlur);
      window.addEventListener("resize", invalidateCenter, { passive: true });
      window.addEventListener("scroll", invalidateCenter, { passive: true });
      node.addEventListener("pointerdown", onTouchDown);
      node.addEventListener("pointermove", onTouchMove);
      node.addEventListener("pointerup", onTouchEnd);
      node.addEventListener("pointercancel", onTouchEnd);
    }

    function stop() {
      if (!active) return;
      active = false;

      // No tilt under reduced motion, so there is nothing to ask permission for
      if (motion.permission === "prompt") motion.permission = "not-required";

      window.removeEventListener("deviceorientation", onOrientation);
      window.removeEventListener("pointermove", onWindowPointerMove);
      document.documentElement.removeEventListener("pointerleave", onPointerExit);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("resize", invalidateCenter);
      window.removeEventListener("scroll", invalidateCenter);
      node.removeEventListener("pointerdown", onTouchDown);
      node.removeEventListener("pointermove", onTouchMove);
      node.removeEventListener("pointerup", onTouchEnd);
      node.removeEventListener("pointercancel", onTouchEnd);

      cancelAnimationFrame(frame);
      frame = 0;
      orientationActive = false;
      neutral = undefined;
      lastReadingTime = 0;
      touchId = undefined;
      current.x = current.y = target.x = target.y = 0;
      write();
    }

    function onReducedMotionChange() {
      if (reducedMotion.matches) stop();
      else start();
    }

    // Attachments re-run when state they read changes; `start()` reads `motion.permission`
    untrack(onReducedMotionChange);
    reducedMotion.addEventListener("change", onReducedMotionChange);

    return () => {
      reducedMotion.removeEventListener("change", onReducedMotionChange);
      stop();
      for (const name of ["--tilt-x", "--tilt-y", "--tilt-nx", "--tilt-ny"]) {
        node.style.removeProperty(name);
      }
    };
  };
}
