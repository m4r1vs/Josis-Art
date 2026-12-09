import type { Picture } from "vite-imagetools";

export type GalleryKind = "painting" | "print" | "film";

export interface GalleryItem {
  id: string;
  kind: GalleryKind;
  bay: 0 | 1 | 2;
  /** Artwork title (not translated for named works; localized "Untitled" otherwise) */
  title: string;
  /** Accessible description for screen readers */
  alt: string;
  /** Deterministic seed for back sticker placement */
  seed: number;
  /** Aspect ratio (width / height) of the artwork media */
  aspect: number;
  /** Enhanced-img picture object (for paintings and prints) */
  picture?: Picture;
  /** Video URL (for films) */
  videoSrc?: string;
  /** Poster URL (for films) */
  posterSrc?: string;
  /** Tiny inline blur placeholder */
  placeholder: string;
}

export interface FocusedFilmControl {
  itemId: string;
  title: string;
  isPlaying: boolean;
  /** Screen-space X coordinate (px) centered beneath the film frame */
  x: number;
  /** Screen-space Y coordinate (px) just below the bottom edge of the film frame */
  y: number;
  visible: boolean;
}

export interface GallerySnapshot {
  focusedIndex: number;
  activeBay: number;
  flippedIds: Record<string, boolean>;
  focusedFilm: FocusedFilmControl | null;
}

export interface GalleryCallbacks {
  onSnapshot: (snapshot: GallerySnapshot) => void;
  onContextLost: () => void;
}
