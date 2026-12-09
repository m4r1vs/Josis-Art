/**
 * Shared playback coordinator for gallery videos:
 * - Caps concurrent decoding to at most one active intersecting video at a time.
 * - Picks the most-visible eligible intersecting video (>= 25% visible) for autoplay.
 * - Honors manual Play/Pause: manually playing a second film pauses the first, and a visitor's
 *   manual pause is preserved when scrolling back into view.
 * - Exposes an active-video state hook (`getActiveVideo`, `isVideoActive`, `onActiveVideoChange`)
 *   so a Three.js gallery can gate `VideoTexture` updates to the single active film.
 */

export interface VideoBudgetRegistration {
  element: HTMLVideoElement;
  autoplay: boolean;
  play: () => void;
  pause: () => void;
}

export interface VideoBudgetController {
  updateVisibility: (isIntersecting: boolean, intersectionRatio: number) => void;
  requestManualPlay: () => void;
  markPausedByVisitor: () => void;
  unregister: () => void;
}

export type ActiveVideoListener = (active: HTMLVideoElement | null) => void;

interface VideoEntry extends VideoBudgetRegistration {
  isIntersecting: boolean;
  intersectionRatio: number;
  pausedByVisitor: boolean;
  manualActive: boolean;
}

const entries = new Set<VideoEntry>();
const listeners = new Set<ActiveVideoListener>();
let activeEntry: VideoEntry | null = null;

function notifyActiveChange(next: VideoEntry | null) {
  const prevElement = activeEntry?.element ?? null;
  const nextElement = next?.element ?? null;
  activeEntry = next;
  if (prevElement === nextElement) return;
  for (const listener of listeners) {
    listener(nextElement);
  }
}

function selectWinner(): VideoEntry | null {
  // Prefer a video the visitor explicitly started, as long as it remains visible
  for (const entry of entries) {
    if (entry.manualActive && entry.isIntersecting && !entry.pausedByVisitor) {
      return entry;
    }
  }

  let best: VideoEntry | null = null;
  for (const entry of entries) {
    if (!entry.autoplay || !entry.isIntersecting || entry.pausedByVisitor) continue;
    if (!best || entry.intersectionRatio > best.intersectionRatio) {
      best = entry;
    }
  }
  return best;
}

function reconcile(preferred?: VideoEntry | null) {
  const winner = preferred === undefined ? selectWinner() : preferred;

  for (const entry of entries) {
    if (entry !== winner) {
      entry.manualActive = false;
      entry.pause();
    }
  }

  notifyActiveChange(winner);

  if (winner) {
    winner.play();
  }
}

export function registerVideo(registration: VideoBudgetRegistration): VideoBudgetController {
  const entry: VideoEntry = {
    ...registration,
    isIntersecting: false,
    intersectionRatio: 0,
    pausedByVisitor: false,
    manualActive: false
  };
  entries.add(entry);

  return {
    updateVisibility(isIntersecting: boolean, intersectionRatio: number) {
      entry.isIntersecting = isIntersecting;
      entry.intersectionRatio = isIntersecting ? intersectionRatio : 0;

      if (!isIntersecting) {
        entry.manualActive = false;
        entry.pause();
      }

      reconcile();
    },

    requestManualPlay() {
      entry.pausedByVisitor = false;
      entry.manualActive = true;
      reconcile(entry);
    },

    markPausedByVisitor() {
      entry.pausedByVisitor = true;
      entry.manualActive = false;
      entry.pause();
      if (activeEntry === entry) {
        notifyActiveChange(null);
      }
    },

    unregister() {
      const wasActive = activeEntry === entry;
      entry.pause();
      entries.delete(entry);
      if (wasActive) {
        reconcile();
      }
    }
  };
}

/** Returns the single currently active video element, or `null` when none is playing */
export function getActiveVideo(): HTMLVideoElement | null {
  return activeEntry?.element ?? null;
}

/** Whether `video` is the single currently active film (for Three.js `VideoTexture` gating) */
export function isVideoActive(video: HTMLVideoElement): boolean {
  return activeEntry?.element === video;
}

/** Subscribes to active-video changes; invokes `listener` immediately with the current state */
export function onActiveVideoChange(listener: ActiveVideoListener): () => void {
  listeners.add(listener);
  listener(getActiveVideo());
  return () => {
    listeners.delete(listener);
  };
}
