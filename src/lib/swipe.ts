import type { Attachment } from "svelte/attachments";

/**
 * Horizontal swipe gesture (touch / pen by default).
 *
 * - `onDrag(dx, width)` reports the horizontal offset while a swipe is in progress
 * - `onRelease(direction)` ends it: `1` (swiped right), `-1` (left) or `0` (cancelled / too short)
 *
 * A swipe only starts after 8 px of mostly horizontal movement, so taps (links, buttons) and
 * vertical drags are left alone. The click that follows a swipe is suppressed.
 */
export type SwipeOptions = {
  onDrag: (dx: number, width: number) => void;
  onRelease: (direction: -1 | 0 | 1) => void;
  pointerTypes?: string[];
};

/** Movement before the gesture is classified (matches the click guard in BusinessCard) */
const SLOP = 8;
/** Horizontal movement must dominate vertical movement by this factor */
const AXIS_RATIO = 1.5;
/** Flick: minimum release velocity (px/ms) and distance (px) */
const FLICK_VELOCITY = 0.5;
const FLICK_DISTANCE = 30;
/** Velocity is measured over the most recent samples within this window (ms) */
const SAMPLE_WINDOW = 100;

type Gesture = {
  id: number;
  x0: number;
  y0: number;
  width: number;
  dragging: boolean;
  samples: { x: number; t: number }[];
};

export function swipe({
  onDrag,
  onRelease,
  pointerTypes = ["touch", "pen"]
}: SwipeOptions): Attachment<HTMLElement> {
  return (node) => {
    let gesture: Gesture | undefined;

    function suppressNextClick() {
      const block = (event: MouseEvent) => {
        event.preventDefault();
        event.stopPropagation();
      };
      node.addEventListener("click", block, { capture: true, once: true });
      // The click (if any) is dispatched right after pointerup; drop the blocker afterwards
      setTimeout(() => node.removeEventListener("click", block, { capture: true }), 0);
    }

    function cancel() {
      if (!gesture) return;
      const wasDragging = gesture.dragging;
      gesture = undefined;
      if (wasDragging) onRelease(0);
    }

    function onPointerDown(event: PointerEvent) {
      if (!pointerTypes.includes(event.pointerType)) return;
      if (gesture || !event.isPrimary) {
        // A second finger means pinch-zoom, never a swipe
        cancel();
        return;
      }
      gesture = {
        id: event.pointerId,
        x0: event.clientX,
        y0: event.clientY,
        width: node.getBoundingClientRect().width || 1,
        dragging: false,
        samples: [{ x: event.clientX, t: event.timeStamp }]
      };
    }

    function onPointerMove(event: PointerEvent) {
      if (!gesture || event.pointerId !== gesture.id) return;
      const dx = event.clientX - gesture.x0;
      const dy = event.clientY - gesture.y0;

      if (!gesture.dragging) {
        if (Math.hypot(dx, dy) <= SLOP) return;
        if (Math.abs(dx) <= AXIS_RATIO * Math.abs(dy)) {
          // Mostly vertical: not a swipe
          gesture = undefined;
          return;
        }
        gesture.dragging = true;
        try {
          node.setPointerCapture(event.pointerId);
        } catch {
          // Synthetic events have no active pointer to capture
        }
      }

      gesture.samples.push({ x: event.clientX, t: event.timeStamp });
      while (gesture.samples.length > 2 && event.timeStamp - gesture.samples[0].t > SAMPLE_WINDOW) {
        gesture.samples.shift();
      }
      onDrag(dx, gesture.width);
    }

    function onPointerUp(event: PointerEvent) {
      if (!gesture || event.pointerId !== gesture.id) return;
      const finished = gesture;
      // Clear first: lostpointercapture fires after pointerup and must not release again
      gesture = undefined;
      if (!finished.dragging) return;

      suppressNextClick();
      const dx = event.clientX - finished.x0;
      const first = finished.samples[0];
      const elapsed = event.timeStamp - first.t;
      const velocity = elapsed > 0 ? (event.clientX - first.x) / elapsed : 0;

      const pastHalf = Math.abs(dx) >= finished.width / 2;
      const flick =
        Math.abs(velocity) >= FLICK_VELOCITY &&
        Math.sign(velocity) === Math.sign(dx) &&
        Math.abs(dx) >= FLICK_DISTANCE;

      onRelease(pastHalf || flick ? (Math.sign(dx) as -1 | 1) : 0);
    }

    function onPointerCancel(event: PointerEvent) {
      if (gesture && event.pointerId === gesture.id) cancel();
    }

    function onLostPointerCapture(event: PointerEvent) {
      // Taking capture makes the touched element (e.g. the flip button) lose its implicit touch
      // capture; that event bubbles up here and must not cancel the swipe that just started
      if (event.target === node) onPointerCancel(event);
    }

    node.addEventListener("pointerdown", onPointerDown);
    node.addEventListener("pointermove", onPointerMove);
    node.addEventListener("pointerup", onPointerUp);
    node.addEventListener("pointercancel", onPointerCancel);
    node.addEventListener("lostpointercapture", onLostPointerCapture);
    window.addEventListener("blur", cancel);

    return () => {
      node.removeEventListener("pointerdown", onPointerDown);
      node.removeEventListener("pointermove", onPointerMove);
      node.removeEventListener("pointerup", onPointerUp);
      node.removeEventListener("pointercancel", onPointerCancel);
      node.removeEventListener("lostpointercapture", onLostPointerCapture);
      window.removeEventListener("blur", cancel);
    };
  };
}
