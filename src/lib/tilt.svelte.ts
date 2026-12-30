import { untrack } from "svelte";
import type { Attachment } from "svelte/attachments";
import { SvelteMap, SvelteSet } from "svelte/reactivity";

/**
 * Unified 3D tilt controller driven by device orientation, falling back to pointer hover
 * (mouse/pen across the viewport) and touch drag on any attached element (the business card
 * or any visible gallery frame).
 *
 * Writes CSS custom properties onto attached nodes for non-WebGL fallback (`--tilt-x`,
 * `--tilt-y`, `--tilt-nx`, `--tilt-ny`) and exposes a shared readable `tiltState` so the
 * Three.js WebGL exhibition scene can tilt both the business card and every visible gallery
 * frame cohesively.
 */

type Permission = "not-required" | "prompt" | "granted" | "denied";

/**
 * iOS (13+) only delivers orientation readings after `requestOrientationPermission()` was
 * called from a user gesture. `"prompt"` means a button offering that should be shown.
 * Stays `"not-required"` during SSR, so rendering depends on it only after hydration.
 */
export const motion = $state<{ permission: Permission }>({ permission: "not-required" });

export interface SharedTiltState {
  /** Smoothed global tilt (-1…1, right / down positive) from orientation or viewport pointer */
  x: number;
  y: number;
  /** True when a hardware orientation sensor is actively driving tilt */
  orientationActive: boolean;
  /** Last viewport pointer position (for per-frame relative tilt & sparkle) */
  pointerX: number;
  pointerY: number;
  /** True when a mouse/pen pointer is currently inside the viewport */
  pointerActive: boolean;
  /** Active touch tilt on a specific element, if any */
  touchNode: HTMLElement | null;
  touchX: number;
  touchY: number;
}

export const tiltState: SharedTiltState = {
  x: 0,
  y: 0,
  orientationActive: false,
  pointerX: 0,
  pointerY: 0,
  pointerActive: false,
  touchNode: null,
  touchX: 0,
  touchY: 0
};

const listeners = new SvelteSet<() => void>();

/** Subscribe to tilt changes (used by the WebGL render loop to wake from idle) */
export function onTiltChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function notifyTiltListeners() {
  for (const cb of listeners) cb();
}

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

/** Maximum card rotation in degrees (for CSS fallback) */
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

/** iPhone / iPad (iPadOS reports a Mac user agent, but has touch points) */
function isAppleTouchDevice(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

function screenAngle(): number {
  const angle =
    screen.orientation?.angle ??
    // iOS < 16.4 has no Screen Orientation API
    (window as unknown as { orientation?: number }).orientation ??
    0;
  return ((angle % 360) + 360) % 360;
}

// --- Shared singleton sensor / pointer manager --------------------------------------------------

interface AttachedEntry {
  node: HTMLElement;
  maxTilt: number;
  writeCss: boolean;
  inViewport: boolean;
}

const attachedNodes = new SvelteMap<HTMLElement, AttachedEntry>();
let globalActive = false;
let globalReducedMotion: MediaQueryList | null = null;
let globalObserver: IntersectionObserver | null = null;
let globalLifecycleListening = false;

const current = { x: 0, y: 0 };
const target = { x: 0, y: 0 };
let frame = 0;
let lastFrameTime = 0;

let neutral: { beta: number; gamma: number } | undefined;
let lastReadingTime = 0;
const SOURCE_RANK = { orientation: 3, absolute: 2, gravity: 1 } as const;
let sourceRank = 0;
let gravity: { x: number; y: number; z: number } | undefined;

function writeCssToNodes() {
  for (const entry of attachedNodes.values()) {
    if (!entry.writeCss) continue;
    const tx = tiltState.touchNode === entry.node ? tiltState.touchX : current.x;
    const ty = tiltState.touchNode === entry.node ? tiltState.touchY : current.y;
    entry.node.style.setProperty("--tilt-x", `${(-ty * entry.maxTilt).toFixed(3)}deg`);
    entry.node.style.setProperty("--tilt-y", `${(tx * entry.maxTilt).toFixed(3)}deg`);
    entry.node.style.setProperty("--tilt-nx", tx.toFixed(4));
    entry.node.style.setProperty("--tilt-ny", ty.toFixed(4));
  }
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
    tiltState.x = current.x;
    tiltState.y = current.y;
    writeCssToNodes();
    notifyTiltListeners();
    frame = 0;
    return;
  }
  tiltState.x = current.x;
  tiltState.y = current.y;
  writeCssToNodes();
  notifyTiltListeners();
  frame = requestAnimationFrame(step);
}

function setTarget(x: number, y: number) {
  target.x = clamp(x);
  target.y = clamp(y);
  if (!frame && globalActive) {
    lastFrameTime = 0;
    frame = requestAnimationFrame(step);
  }
}

function onWindowPointerMove(event: PointerEvent) {
  if (tiltState.orientationActive || event.pointerType === "touch") return;
  tiltState.pointerX = event.clientX;
  tiltState.pointerY = event.clientY;
  tiltState.pointerActive = true;
  const nx = (event.clientX - window.innerWidth / 2) / (window.innerWidth / 2);
  const ny = (event.clientY - window.innerHeight / 2) / (window.innerHeight / 2);
  setTarget(nx, ny);
  notifyTiltListeners();
}

function onPointerExit(event: PointerEvent) {
  if (tiltState.orientationActive || event.pointerType === "touch") return;
  tiltState.pointerActive = false;
  setTarget(0, 0);
  notifyTiltListeners();
}

function onBlur() {
  if (tiltState.orientationActive) return;
  tiltState.pointerActive = false;
  tiltState.touchNode = null;
  tiltState.touchX = 0;
  tiltState.touchY = 0;
  setTarget(0, 0);
  notifyTiltListeners();
}

function onOrientation(event: DeviceOrientationEvent) {
  if (event.beta === null || event.gamma === null) return;
  applyReading(SOURCE_RANK.orientation, event.beta, event.gamma, event.timeStamp);
}

function onAbsoluteOrientation(event: DeviceOrientationEvent) {
  if (event.beta === null || event.gamma === null) return;
  applyReading(SOURCE_RANK.absolute, event.beta, event.gamma, event.timeStamp);
}

function onMotion(event: DeviceMotionEvent) {
  if (sourceRank > SOURCE_RANK.gravity) return;
  const g = event.accelerationIncludingGravity;
  if (!g || g.x === null || g.y === null || g.z === null) return;
  gravity = gravity
    ? {
        x: gravity.x + 0.25 * (g.x - gravity.x),
        y: gravity.y + 0.25 * (g.y - gravity.y),
        z: gravity.z + 0.25 * (g.z - gravity.z)
      }
    : { x: g.x, y: g.y, z: g.z };
  if (Math.hypot(gravity.x, gravity.y, gravity.z) < 1) return;
  const toDeg = 180 / Math.PI;
  const beta = Math.atan2(gravity.y, gravity.z) * toDeg;
  const gamma = Math.atan2(-gravity.x, Math.hypot(gravity.y, gravity.z)) * toDeg;
  applyReading(SOURCE_RANK.gravity, beta, gamma, event.timeStamp);
}

function applyReading(rank: number, beta: number, gamma: number, timeStamp: number) {
  if (rank < sourceRank) return;
  if (rank > sourceRank) {
    sourceRank = rank;
    neutral = undefined;
    lastReadingTime = 0;
  }

  hasReading = true;
  if (motion.permission === "prompt") motion.permission = "granted";
  if (!tiltState.orientationActive) {
    tiltState.orientationActive = true;
    tiltState.touchNode = null;
  }

  const dt = lastReadingTime ? clamp((timeStamp - lastReadingTime) / 1000, 0, 0.1) : 0;
  lastReadingTime = timeStamp;

  if (!neutral) {
    neutral = { beta, gamma };
  } else {
    const alpha = 1 - Math.exp(-dt / NEUTRAL_TAU);
    neutral.beta = wrap180(neutral.beta + alpha * wrap180(beta - neutral.beta));
    neutral.gamma = wrap180(neutral.gamma + alpha * wrap180(gamma - neutral.gamma));
  }

  const dBeta =
    clamp(wrap180(beta - neutral.beta), -INPUT_RANGE, INPUT_RANGE) * gimbalWeight(gamma);
  const dGamma =
    clamp(wrap180(gamma - neutral.gamma), -INPUT_RANGE, INPUT_RANGE) * gimbalWeight(beta);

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

  let x = clamp(-sy / INPUT_RANGE);
  let y = clamp(-sx / INPUT_RANGE);
  if (Math.abs(x) < DEAD_ZONE && Math.abs(y) < DEAD_ZONE) x = y = 0;
  if (Math.abs(x - target.x) > DEAD_ZONE || Math.abs(y - target.y) > DEAD_ZONE) {
    setTarget(x, y);
  }
}

function startGlobal() {
  if (globalActive) return;
  globalActive = true;

  if (
    typeof orientationEventStatic()?.requestPermission === "function" &&
    isAppleTouchDevice() &&
    !hasReading &&
    motion.permission === "not-required"
  ) {
    motion.permission = "prompt";
  }

  window.addEventListener("deviceorientation", onOrientation);
  window.addEventListener("deviceorientationabsolute", onAbsoluteOrientation);
  window.addEventListener("devicemotion", onMotion);
  window.addEventListener("pointermove", onWindowPointerMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onPointerExit);
  window.addEventListener("blur", onBlur);
}

function stopGlobal(resetPermission = false) {
  // No tilt under reduced motion (or after unmount), so there is nothing to ask permission for;
  // keep `"prompt"` across off-screen/hidden pauses so the iOS button does not unmount on scroll
  if (resetPermission && motion.permission === "prompt") {
    motion.permission = "not-required";
  }
  if (!globalActive) return;
  globalActive = false;

  window.removeEventListener("deviceorientation", onOrientation);
  window.removeEventListener("deviceorientationabsolute", onAbsoluteOrientation);
  window.removeEventListener("devicemotion", onMotion);
  window.removeEventListener("pointermove", onWindowPointerMove);
  document.documentElement.removeEventListener("pointerleave", onPointerExit);
  window.removeEventListener("blur", onBlur);

  cancelAnimationFrame(frame);
  frame = 0;
  tiltState.orientationActive = false;
  tiltState.pointerActive = false;
  tiltState.touchNode = null;
  tiltState.touchX = 0;
  tiltState.touchY = 0;
  neutral = undefined;
  lastReadingTime = 0;
  sourceRank = 0;
  gravity = undefined;
  current.x = current.y = target.x = target.y = 0;
  tiltState.x = 0;
  tiltState.y = 0;
  writeCssToNodes();
  notifyTiltListeners();
}

function hasVisibleNode(): boolean {
  for (const entry of attachedNodes.values()) {
    if (entry.inViewport) return true;
  }
  return false;
}

function syncGlobalLifecycle() {
  const reduced = globalReducedMotion?.matches ?? false;
  if (!reduced && !document.hidden && hasVisibleNode()) {
    startGlobal();
  } else {
    stopGlobal(attachedNodes.size === 0 || reduced);
  }
}

function ensureGlobalLifecycleListeners() {
  if (!globalReducedMotion) {
    globalReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  }
  if (!globalLifecycleListening) {
    globalLifecycleListening = true;
    globalReducedMotion.addEventListener("change", syncGlobalLifecycle);
    document.addEventListener("visibilitychange", syncGlobalLifecycle);
  }
  if (!globalObserver && typeof IntersectionObserver !== "undefined") {
    globalObserver = new IntersectionObserver(
      (entries) => {
        let changed = false;
        for (const ioEntry of entries) {
          const entry = attachedNodes.get(ioEntry.target as HTMLElement);
          if (entry && entry.inViewport !== ioEntry.isIntersecting) {
            entry.inViewport = ioEntry.isIntersecting;
            changed = true;
          }
        }
        if (changed) syncGlobalLifecycle();
      },
      { threshold: 0 }
    );
  }
}

function teardownGlobalLifecycleListeners() {
  if (globalLifecycleListening) {
    globalLifecycleListening = false;
    globalReducedMotion?.removeEventListener("change", syncGlobalLifecycle);
    document.removeEventListener("visibilitychange", syncGlobalLifecycle);
  }
  if (globalObserver) {
    globalObserver.disconnect();
    globalObserver = null;
  }
}

export interface TiltOptions {
  /** Maximum CSS fallback tilt angle in degrees (default: 10) */
  maxTilt?: number;
  /** Whether to write CSS custom properties onto the element (default: true) */
  writeCss?: boolean;
}

export function tilt(options: TiltOptions = {}): Attachment<HTMLElement> {
  const maxTilt = options.maxTilt ?? MAX_TILT;
  const writeCss = options.writeCss ?? true;

  return (node) => {
    ensureGlobalLifecycleListeners();

    const entry: AttachedEntry = {
      node,
      maxTilt,
      writeCss,
      inViewport: typeof IntersectionObserver === "undefined"
    };
    attachedNodes.set(node, entry);
    globalObserver?.observe(node);

    let touchId: number | undefined;

    function updateTouchTarget(event: PointerEvent) {
      const rect = node.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = clamp((event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2));
      const ny = clamp((event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2));
      tiltState.touchNode = node;
      tiltState.touchX = nx;
      tiltState.touchY = ny;
      setTarget(nx, ny);
      writeCssToNodes();
      notifyTiltListeners();
    }

    function onTouchDown(event: PointerEvent) {
      if (
        globalReducedMotion?.matches ||
        tiltState.orientationActive ||
        event.pointerType !== "touch" ||
        touchId !== undefined
      ) {
        return;
      }
      touchId = event.pointerId;
      updateTouchTarget(event);
    }

    function onTouchMove(event: PointerEvent) {
      if (tiltState.orientationActive || event.pointerId !== touchId) return;
      updateTouchTarget(event);
    }

    function onTouchEnd(event: PointerEvent) {
      if (event.pointerId !== touchId) return;
      touchId = undefined;
      if (tiltState.touchNode === node) {
        tiltState.touchNode = null;
        tiltState.touchX = 0;
        tiltState.touchY = 0;
      }
      if (!tiltState.orientationActive) {
        setTarget(0, 0);
        writeCssToNodes();
        notifyTiltListeners();
      }
    }

    node.addEventListener("pointerdown", onTouchDown);
    node.addEventListener("pointermove", onTouchMove);
    node.addEventListener("pointerup", onTouchEnd);
    node.addEventListener("pointercancel", onTouchEnd);

    // Attachments re-run when state they read changes; `startGlobal()` / `stopGlobal()` read `motion.permission`
    untrack(syncGlobalLifecycle);

    return () => {
      globalObserver?.unobserve(node);
      node.removeEventListener("pointerdown", onTouchDown);
      node.removeEventListener("pointermove", onTouchMove);
      node.removeEventListener("pointerup", onTouchEnd);
      node.removeEventListener("pointercancel", onTouchEnd);
      if (tiltState.touchNode === node) {
        tiltState.touchNode = null;
        tiltState.touchX = 0;
        tiltState.touchY = 0;
      }
      attachedNodes.delete(node);
      syncGlobalLifecycle();
      if (attachedNodes.size === 0) {
        teardownGlobalLifecycleListeners();
      }
      if (writeCss) {
        for (const name of ["--tilt-x", "--tilt-y", "--tilt-nx", "--tilt-ny"]) {
          node.style.removeProperty(name);
        }
      }
    };
  };
}
