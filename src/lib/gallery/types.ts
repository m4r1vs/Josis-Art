export type GalleryItemKind = "picture" | "film";
export type GalleryItemGroup = "hero" | "painting" | "print" | "film";

export interface GalleryItem {
  id: string;
  kind: GalleryItemKind;
  group: GalleryItemGroup;
  title: string;
  alt: string;
  seed: number;
  aspectRatio: number;
  frameRatio?: number;
  imageUrl: string;
  videoUrl?: string;
  mobileVideoUrl?: string;
}

export interface CardConfig {
  frontImageUrl: string;
  name: string;
  email: string;
  emailLabel: string;
  instagramHandle: string;
  instagramLabel: string;
  paypalHandle: string;
  paypalLabel: string;
}

export interface PageRect {
  /** Center X relative to viewport horizontal center, in CSS px */
  pageX: number;
  /** Center Y relative to document top, in CSS px */
  pageY: number;
  /** Outer width in CSS px */
  width: number;
  /** Outer height in CSS px */
  height: number;
}

export interface LayoutMeasurement {
  card: PageRect | null;
  items: Record<string, PageRect>;
  heroFrameCenterPageY: number;
  viewportWidth: number;
  viewportHeight: number;
}

export interface SceneSnapshot {
  cardFlipped: boolean;
  flippedIds: Record<string, boolean>;
  playingFilmIds: Record<string, boolean>;
}

export interface GallerySceneOptions {
  canvas: HTMLCanvasElement;
  card: CardConfig;
  items: GalleryItem[];
  playLabel: string;
  pauseLabel: string;
  wallLightUrl: string;
  wallDarkUrl: string;
  paperTextureUrl: string;
  plywoodTextureUrl: string;
  tvTextureUrl: string;
  measureLayout: () => LayoutMeasurement;
  onStateChange?: (snapshot: SceneSnapshot) => void;
  onContextLost?: () => void;
}
