import { getContext, setContext } from "svelte";
import { SvelteMap } from "svelte/reactivity";

export type FrameBackKind = "wood" | "television";

export interface CardRegistration {
  stageEl: HTMLElement;
  backEl: HTMLElement;
  getImgEl: () => HTMLImageElement | null;
  getTurns: () => number;
  getDragAngle: () => number;
  isDragging: () => boolean;
  isFlipped: () => boolean;
}

export interface FrameRegistration {
  id: string;
  stageEl: HTMLElement;
  back: FrameBackKind;
  label: string;
  seed: number;
  getMediaEl: () => HTMLImageElement | HTMLVideoElement | null;
  getTurns: () => number;
  getDragAngle: () => number;
  isDragging: () => boolean;
  isHovered: () => boolean;
  isFlipped: () => boolean;
  isVideoPaused?: () => boolean;
  getPosterUrl?: () => string | undefined;
  getBackButtonEl?: () => HTMLButtonElement | null;
  isBackButtonHovered?: () => boolean;
  isBackButtonPressed?: () => boolean;
}

export interface ExhibitionContext {
  /** True once the Three.js WebGL scene has initialized and rendered its first frame */
  webglActive: boolean;
  /** Registered business card (landing hero) */
  card: CardRegistration | null;
  /** Registered turnable gallery frames (pictures + films) */
  frames: Map<string, FrameRegistration>;
  /** Current normalized hero scroll progress (0 = top, 1 = 100svh down) */
  scrollProgress: number;
  /** Register the business card; returns unregister cleanup */
  registerCard: (entry: CardRegistration) => () => void;
  /** Register a gallery frame; returns unregister cleanup */
  registerFrame: (entry: FrameRegistration) => () => void;
  /** Notify the WebGL scene that state/media/layout changed and a render is needed */
  requestRender: () => void;
  /** Notify the WebGL scene that a frame's back texture (e.g. TV play LED or card back) changed */
  markBackDirty: (id: string) => void;
  /** Notify the WebGL scene that a media texture updated (e.g. image loaded or video started) */
  markMediaDirty: (id: string) => void;
  /** Attach scene listener callbacks (called by exhibition-scene.ts after lazy load) */
  _setSceneHooks: (
    hooks: {
      requestRender: () => void;
      markBackDirty: (id: string) => void;
      markMediaDirty: (id: string) => void;
      onRegistryChange: () => void;
    } | null
  ) => void;
}

const CONTEXT_KEY = Symbol("josis-exhibition-webgl");

export function createExhibitionContext(): ExhibitionContext {
  let hooks: {
    requestRender: () => void;
    markBackDirty: (id: string) => void;
    markMediaDirty: (id: string) => void;
    onRegistryChange: () => void;
  } | null = null;

  const frames = new SvelteMap<string, FrameRegistration>();

  const ctx = $state<ExhibitionContext>({
    webglActive: false,
    card: null,
    frames,
    scrollProgress: 0,
    registerCard(entry) {
      ctx.card = entry;
      hooks?.onRegistryChange();
      return () => {
        if (ctx.card === entry) {
          ctx.card = null;
          hooks?.onRegistryChange();
        }
      };
    },
    registerFrame(entry) {
      frames.set(entry.id, entry);
      hooks?.onRegistryChange();
      return () => {
        if (frames.get(entry.id) === entry) {
          frames.delete(entry.id);
          hooks?.onRegistryChange();
        }
      };
    },
    requestRender() {
      hooks?.requestRender();
    },
    markBackDirty(id) {
      hooks?.markBackDirty(id);
    },
    markMediaDirty(id) {
      hooks?.markMediaDirty(id);
    },
    _setSceneHooks(nextHooks) {
      hooks = nextHooks;
    }
  });

  setContext(CONTEXT_KEY, ctx);
  return ctx;
}

export function getExhibitionContext(): ExhibitionContext | undefined {
  return getContext<ExhibitionContext | undefined>(CONTEXT_KEY);
}
