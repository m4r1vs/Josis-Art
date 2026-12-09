import * as THREE from "three";
import {
  createContactShadowMaterial,
  createEdgeSparkleMaterial,
  createGalleryWallMaterial
} from "./shaders";
import { createTvBackTexture, createWoodBackTexture, extractPictureUrl } from "./textures";
import type { FocusedFilmControl, GalleryCallbacks, GalleryItem, GallerySnapshot } from "./types";

interface FilmRuntime {
  video: HTMLVideoElement;
  videoTexture: THREE.VideoTexture | null;
  posterTexture: THREE.Texture | null;
  active: boolean;
  isPlaying: boolean;
  pausedByVisitor: boolean;
  onLoadedData: () => void;
  onPlay: () => void;
  onPause: () => void;
}

interface FrameNode {
  index: number;
  item: GalleryItem;
  x: number;
  y: number;
  outerW: number;
  outerH: number;
  depth: number;
  root: THREE.Group;
  pivot: THREE.Group;
  hitMesh: THREE.Mesh;
  frontMesh: THREE.Mesh;
  frontMaterial: THREE.MeshStandardMaterial;
  backMaterial: THREE.MeshStandardMaterial;
  shadowMaterial: THREE.ShaderMaterial;
  sparkleMaterial: THREE.ShaderMaterial;
  currentFlip: number;
  targetFlip: number;
  flipped: boolean;
  currentScale: number;
  currentZ: number;
  currentTiltX: number;
  currentTiltY: number;
  film?: FilmRuntime;
}

const FRAME_DEPTH = 0.085;
const MOULDING_WIDTH = 0.068;
const CAMERA_FOV = 38;
const SNAP_DELAY_MS = 180;
const DRAG_THRESHOLD_PX = 8;

/** Checks if WebGL is supported without leaking a context slot. */
export function isWebGLAvailable(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return false;
    const ext = gl.getExtension("WEBGL_lose_context");
    ext?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function detectDarkTheme(): boolean {
  if (typeof document === "undefined" || typeof window === "undefined") return false;
  const forced = document.documentElement.getAttribute("data-theme");
  if (forced === "dark") return true;
  if (forced === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export class GalleryRoomController {
  private canvas: HTMLCanvasElement;
  private items: GalleryItem[];
  private callbacks: GalleryCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2(0, 0);
  private projVec = new THREE.Vector3();

  private textureLoader = new THREE.TextureLoader();
  private sharedPlaneGeo = new THREE.PlaneGeometry(1, 1);
  private sharedBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  private frameWoodMat: THREE.MeshStandardMaterial;
  private matBoardMat: THREE.MeshStandardMaterial;
  private wallMat: THREE.ShaderMaterial;
  private floorMat: THREE.MeshStandardMaterial;
  private floorLineMat: THREE.MeshBasicMaterial;
  private ambientLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;

  private frames: FrameNode[] = [];
  private hitMeshes: THREE.Mesh[] = [];
  private disposableTextures: THREE.Texture[] = [];

  private isDark = detectDarkTheme();
  private disposed = false;
  private rafId = 0;
  private clock = new THREE.Clock();

  // Camera rail state
  private railMinX = 0;
  private railMaxX = 0;
  private cameraX = 0;
  private targetX = 0;
  private cameraZ = 5.6;
  private focusedIndex = 0;
  private hoveredIndex = -1;
  private snapTimer: ReturnType<typeof setTimeout> | null = null;

  // Pointer, drag & orientation tilt state
  private tiltTargetX = 0;
  private tiltTargetY = 0;
  private orientationActive = false;
  private neutralBeta: number | null = null;
  private neutralGamma: number | null = null;

  private pointerDown = false;
  private pointerId = -1;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragLastX = 0;
  private dragMoved = false;
  private dragVelocityX = 0;

  // Snapshot throttle
  private lastSnapshotKey = "";
  private lastFilmPosKey = "";

  // Observers
  private colorSchemeMql: MediaQueryList;
  private themeObserver: MutationObserver;

  constructor(canvas: HTMLCanvasElement, items: GalleryItem[], callbacks: GalleryCallbacks) {
    this.canvas = canvas;
    this.items = items;
    this.callbacks = callbacks;

    // Renderer: capped pixel ratio <= 2, no shadow maps (using lightweight contact shadow shaders)
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = false;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.isDark ? 0x111110 : 0xf4f3ef);

    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(CAMERA_FOV, width / Math.max(height, 1), 0.1, 60);
    this.camera.position.set(0, 0.04, this.cameraZ);

    // Shared materials
    this.frameWoodMat = new THREE.MeshStandardMaterial({
      color: this.isDark ? 0x3b3833 : 0x1e1c1a,
      roughness: 0.58,
      metalness: 0.08
    });
    this.matBoardMat = new THREE.MeshStandardMaterial({
      color: 0xfdfcf9,
      emissive: 0xfaf9f6,
      emissiveIntensity: 0.28,
      roughness: 0.92,
      metalness: 0.0
    });
    this.wallMat = createGalleryWallMaterial(this.isDark);
    this.floorMat = new THREE.MeshStandardMaterial({
      color: this.isDark ? 0x1a1a18 : 0xf0eee8,
      emissive: this.isDark ? 0x111110 : 0xeceae4,
      emissiveIntensity: 0.32,
      roughness: 0.9,
      metalness: 0.0
    });
    this.floorLineMat = new THREE.MeshBasicMaterial({
      color: this.isDark ? 0x2c2b28 : 0xdad7cf
    });

    // Soft museum lighting
    this.ambientLight = new THREE.HemisphereLight(
      this.isDark ? 0xf5efe6 : 0xfffdf8,
      this.isDark ? 0x161614 : 0xdad6cc,
      this.isDark ? 1.15 : 1.55
    );
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xfffaf0, this.isDark ? 0.95 : 1.1);
    this.keyLight.position.set(2.5, 4.5, 5.5);
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0xf2efe8, this.isDark ? 0.35 : 0.45);
    this.fillLight.position.set(-3.5, 1.5, 4.0);
    this.scene.add(this.fillLight);

    this.buildFrames();
    this.buildArchitecture();
    this.handleResize();

    // Start at first artwork
    if (this.frames.length > 0) {
      this.cameraX = this.frames[0].x;
      this.targetX = this.frames[0].x;
      this.focusedIndex = 0;
    }

    this.syncActiveFilms();
    this.emitSnapshot(true);

    // Theme watchers
    this.colorSchemeMql = window.matchMedia("(prefers-color-scheme: dark)");
    this.colorSchemeMql.addEventListener("change", this.onThemeChange);
    this.themeObserver = new MutationObserver(this.onThemeChange);
    this.themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });

    // Input & lifecycle listeners
    window.addEventListener("resize", this.handleResize, { passive: true });
    canvas.addEventListener("wheel", this.onWheel, { passive: false });
    canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove, { passive: true });
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerUp);
    canvas.addEventListener("pointerleave", this.onPointerLeave);
    canvas.addEventListener("webglcontextlost", this.onContextLost, false);
    window.addEventListener("deviceorientation", this.onDeviceOrientation);

    this.clock.start();
    this.animate();
  }

  private buildArchitecture(): void {
    const span = Math.max(24, this.railMaxX - this.railMinX + 26);
    const centerX = (this.railMinX + this.railMaxX) / 2;

    // Gallery wall plane
    const wallMesh = new THREE.Mesh(this.sharedPlaneGeo, this.wallMat);
    wallMesh.scale.set(span, 9.5, 1);
    wallMesh.position.set(centerX, 1.2, 0);
    this.scene.add(wallMesh);

    // Gallery floor plane
    const floorY = -1.96;
    const floorMesh = new THREE.Mesh(this.sharedPlaneGeo, this.floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.scale.set(span, 14, 1);
    floorMesh.position.set(centerX, floorY, 7);
    this.scene.add(floorMesh);

    // Architectural baseboard / floor seam line
    const floorLine = new THREE.Mesh(this.sharedPlaneGeo, this.floorLineMat);
    floorLine.scale.set(span, 0.018, 1);
    floorLine.position.set(centerX, floorY + 0.01, 0.004);
    this.scene.add(floorLine);
  }

  private buildFrames(): void {
    let cursorX = 0;

    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      if (i > 0) {
        const prev = this.items[i - 1];
        const bayGap = item.bay !== prev.bay ? 0.65 : 0;
        cursorX += 3.15 + bayGap;
      }

      // Artwork & frame dimensions
      const isFilm = item.kind === "film";
      const isPrint = item.kind === "print";

      let artW: number;
      let artH: number;
      let matPadX: number;
      let matPadY: number;

      if (isFilm) {
        artW = 1.62;
        artH = artW / Math.max(item.aspect, 1.2);
        matPadX = 0.14;
        matPadY = 0.14;
      } else if (isPrint) {
        artH = 1.46;
        artW = artH * item.aspect;
        matPadX = 0.24;
        matPadY = 0.26;
      } else {
        artH = 1.58;
        artW = artH * item.aspect;
        matPadX = 0.21;
        matPadY = 0.23;
      }

      const innerW = artW + matPadX * 2;
      const innerH = artH + matPadY * 2;
      const outerW = innerW + MOULDING_WIDTH * 2;
      const outerH = innerH + MOULDING_WIDTH * 2;

      const root = new THREE.Group();
      const yOffset = isFilm ? 0.08 : 0.1;
      root.position.set(cursorX, yOffset, 0);

      // Soft contact shadow plane sitting flush on the wall behind the frame
      const shadowMaterial = createContactShadowMaterial(this.isDark);
      const shadowMesh = new THREE.Mesh(this.sharedPlaneGeo, shadowMaterial);
      shadowMesh.scale.set(outerW * 1.48, outerH * 1.48, 1);
      shadowMesh.position.set(0, 0, 0.006);
      root.add(shadowMesh);

      // Pivot group for 3D flip, wall lift, and interactive tilt
      const pivot = new THREE.Group();
      pivot.position.set(0, 0, FRAME_DEPTH / 2 + 0.015);
      root.add(pivot);

      // 4 dark-wood moulding rails (reusing sharedBoxGeo & shared frameWoodMat)
      const topRail = new THREE.Mesh(this.sharedBoxGeo, this.frameWoodMat);
      topRail.scale.set(outerW, MOULDING_WIDTH, FRAME_DEPTH);
      topRail.position.set(0, (outerH - MOULDING_WIDTH) / 2, 0);
      pivot.add(topRail);

      const bottomRail = new THREE.Mesh(this.sharedBoxGeo, this.frameWoodMat);
      bottomRail.scale.set(outerW, MOULDING_WIDTH, FRAME_DEPTH);
      bottomRail.position.set(0, -(outerH - MOULDING_WIDTH) / 2, 0);
      pivot.add(bottomRail);

      const leftRail = new THREE.Mesh(this.sharedBoxGeo, this.frameWoodMat);
      leftRail.scale.set(MOULDING_WIDTH, innerH, FRAME_DEPTH);
      leftRail.position.set(-(outerW - MOULDING_WIDTH) / 2, 0, 0);
      pivot.add(leftRail);

      const rightRail = new THREE.Mesh(this.sharedBoxGeo, this.frameWoodMat);
      rightRail.scale.set(MOULDING_WIDTH, innerH, FRAME_DEPTH);
      rightRail.position.set((outerW - MOULDING_WIDTH) / 2, 0, 0);
      pivot.add(rightRail);

      // Crisp white passe-partout mat recessed slightly inside the moulding
      const matMesh = new THREE.Mesh(this.sharedPlaneGeo, this.matBoardMat);
      matMesh.scale.set(innerW, innerH, 1);
      matMesh.position.set(0, 0, FRAME_DEPTH / 2 - 0.024);
      pivot.add(matMesh);

      // Front artwork / film surface
      const frontMaterial = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: isFilm ? 0.25 : 0.72,
        metalness: 0.02
      });

      const frontMesh = new THREE.Mesh(this.sharedPlaneGeo, frontMaterial);
      frontMesh.scale.set(artW, artH, 1);
      frontMesh.position.set(0, 0, FRAME_DEPTH / 2 - 0.016);
      pivot.add(frontMesh);

      // Back panel (birch plywood + title sticker for pictures; matte TV housing + barcode for films)
      const backTex = isFilm
        ? createTvBackTexture(item.title)
        : createWoodBackTexture(item.title, item.seed, this.isDark);
      this.disposableTextures.push(backTex);

      const backMaterial = new THREE.MeshStandardMaterial({
        map: backTex,
        roughness: isFilm ? 0.55 : 0.86,
        metalness: isFilm ? 0.12 : 0.0
      });
      const backMesh = new THREE.Mesh(this.sharedPlaneGeo, backMaterial);
      backMesh.scale.set(outerW - 0.01, outerH - 0.01, 1);
      backMesh.rotation.y = Math.PI;
      backMesh.position.set(0, 0, -FRAME_DEPTH / 2 - 0.002);
      pivot.add(backMesh);

      // Understated warm pinpoint edge sparkle at the upper-right frame corner
      const sparkleMaterial = createEdgeSparkleMaterial();
      const sparkleMesh = new THREE.Mesh(this.sharedPlaneGeo, sparkleMaterial);
      sparkleMesh.scale.set(0.26, 0.26, 1);
      sparkleMesh.position.set(outerW / 2 - 0.015, outerH / 2 - 0.015, FRAME_DEPTH / 2 + 0.014);
      pivot.add(sparkleMesh);

      // Invisible raycast target covering the whole frame for reliable click/hover detection
      const hitMesh = new THREE.Mesh(
        this.sharedPlaneGeo,
        new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
      );
      hitMesh.scale.set(outerW + 0.06, outerH + 0.06, 1);
      hitMesh.position.set(0, 0, 0);
      hitMesh.userData = { frameIndex: i };
      pivot.add(hitMesh);
      this.hitMeshes.push(hitMesh);

      this.scene.add(root);

      const frameNode: FrameNode = {
        index: i,
        item,
        x: cursorX,
        y: yOffset,
        outerW,
        outerH,
        depth: FRAME_DEPTH,
        root,
        pivot,
        hitMesh,
        frontMesh,
        frontMaterial,
        backMaterial,
        shadowMaterial,
        sparkleMaterial,
        currentFlip: 0,
        targetFlip: 0,
        flipped: false,
        currentScale: i === 0 ? 1.05 : 0.92,
        currentZ: i === 0 ? 0.16 : 0,
        currentTiltX: 0,
        currentTiltY: 0
      };

      // Load picture or film poster texture
      if (isFilm && item.posterSrc && item.videoSrc) {
        const video = document.createElement("video");
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.crossOrigin = "anonymous";
        video.preload = "none";

        const filmRuntime: FilmRuntime = {
          video,
          videoTexture: null,
          posterTexture: null,
          active: false,
          isPlaying: false,
          pausedByVisitor: true,
          onLoadedData: () => {
            if (this.disposed || !filmRuntime.active || filmRuntime.video.paused) return;
            if (!filmRuntime.videoTexture) {
              const vt = new THREE.VideoTexture(video);
              vt.colorSpace = THREE.SRGBColorSpace;
              vt.minFilter = THREE.LinearFilter;
              vt.magFilter = THREE.LinearFilter;
              filmRuntime.videoTexture = vt;
            }
            frontMaterial.map = filmRuntime.videoTexture;
            frontMaterial.needsUpdate = true;
          },
          onPlay: () => {
            filmRuntime.isPlaying = true;
            if (!this.disposed && filmRuntime.active) {
              if (!filmRuntime.videoTexture) {
                const vt = new THREE.VideoTexture(video);
                vt.colorSpace = THREE.SRGBColorSpace;
                vt.minFilter = THREE.LinearFilter;
                vt.magFilter = THREE.LinearFilter;
                filmRuntime.videoTexture = vt;
              }
              frontMaterial.map = filmRuntime.videoTexture;
              frontMaterial.needsUpdate = true;
            }
            this.emitSnapshot(true);
          },
          onPause: () => {
            filmRuntime.isPlaying = false;
            this.emitSnapshot(true);
          }
        };

        video.addEventListener("loadeddata", filmRuntime.onLoadedData);
        video.addEventListener("play", filmRuntime.onPlay);
        video.addEventListener("pause", filmRuntime.onPause);
        frameNode.film = filmRuntime;

        this.textureLoader.load(item.posterSrc, (tex) => {
          if (this.disposed) {
            tex.dispose();
            return;
          }
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 4;
          filmRuntime.posterTexture = tex;
          this.disposableTextures.push(tex);
          if (!filmRuntime.videoTexture) {
            frontMaterial.map = tex;
            frontMaterial.needsUpdate = true;
          }
        });
      } else if (item.picture) {
        const url = extractPictureUrl(item.picture);
        this.textureLoader.load(url, (tex) => {
          if (this.disposed) {
            tex.dispose();
            return;
          }
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 4;
          this.disposableTextures.push(tex);
          frontMaterial.map = tex;
          frontMaterial.needsUpdate = true;
        });
      }

      this.frames.push(frameNode);
    }

    this.railMinX = this.frames.length > 0 ? this.frames[0].x : 0;
    this.railMaxX = this.frames.length > 0 ? this.frames[this.frames.length - 1].x : 0;
  }

  /**
   * Decode only the focused or immediately adjacent film (`|index - focusedIndex| <= 1`)
   * to conserve mobile memory; detach off-screen videos back to their WebP poster.
   */
  private syncActiveFilms(): void {
    for (const frame of this.frames) {
      const film = frame.film;
      if (!film || !frame.item.videoSrc) continue;

      const dist = Math.abs(frame.index - this.focusedIndex);
      const shouldDecode = dist <= 1;

      if (shouldDecode && !film.active) {
        film.active = true;
        film.video.preload = "auto";
        film.video.src = frame.item.videoSrc;
        film.video.load();
      } else if (!shouldDecode && film.active) {
        film.active = false;
        film.video.pause();
        film.isPlaying = false;
        film.pausedByVisitor = true;
        if (film.posterTexture) {
          frame.frontMaterial.map = film.posterTexture;
          frame.frontMaterial.needsUpdate = true;
        }
        if (film.videoTexture) {
          film.videoTexture.dispose();
          film.videoTexture = null;
        }
        film.video.removeAttribute("src");
        film.video.load();
      } else if (dist > 0 && film.isPlaying) {
        // Pause adjacent films when no longer focused
        film.video.pause();
      }
    }
  }

  public focusIndex(index: number): void {
    if (this.frames.length === 0) return;
    const clamped = Math.max(0, Math.min(this.frames.length - 1, index));
    this.focusedIndex = clamped;
    this.targetX = this.frames[clamped].x;
    this.syncActiveFilms();
    this.emitSnapshot(true);
  }

  public focusBay(bay: number): void {
    const idx = this.frames.findIndex((f) => f.item.bay === bay);
    if (idx >= 0) this.focusIndex(idx);
  }

  public stepWork(delta: -1 | 1): void {
    this.focusIndex(this.focusedIndex + delta);
  }

  public toggleFlip(index = this.focusedIndex): void {
    const frame = this.frames[index];
    if (!frame) return;
    frame.flipped = !frame.flipped;
    frame.targetFlip = frame.flipped ? Math.PI : 0;
    this.emitSnapshot(true);
  }

  public toggleFilmPlayback(index = this.focusedIndex): void {
    const frame = this.frames[index];
    if (!frame?.film || !frame.item.videoSrc) return;
    const film = frame.film;

    if (!film.active) {
      film.active = true;
      film.video.preload = "auto";
      film.video.src = frame.item.videoSrc;
      film.video.load();
    }

    if (film.video.paused) {
      film.pausedByVisitor = false;
      film.video.play().catch(() => {});
    } else {
      film.pausedByVisitor = true;
      film.video.pause();
    }
    this.emitSnapshot(true);
  }

  private scheduleSnap(): void {
    if (this.snapTimer) clearTimeout(this.snapTimer);
    this.snapTimer = setTimeout(() => {
      const nearest = this.findNearestFrameIndex(this.targetX);
      if (nearest >= 0) {
        this.focusIndex(nearest);
      }
    }, SNAP_DELAY_MS);
  }

  private findNearestFrameIndex(x: number): number {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < this.frames.length; i++) {
      const d = Math.abs(this.frames[i].x - x);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  private onThemeChange = (): void => {
    const dark = detectDarkTheme();
    if (dark === this.isDark) return;
    this.isDark = dark;

    this.scene.background = new THREE.Color(dark ? 0x111110 : 0xf4f3ef);
    this.frameWoodMat.color.setHex(dark ? 0x3b3833 : 0x1e1c1a);
    this.floorMat.color.setHex(dark ? 0x1a1a18 : 0xf0eee8);
    this.floorMat.emissive.setHex(dark ? 0x111110 : 0xeceae4);
    this.floorLineMat.color.setHex(dark ? 0x2c2b28 : 0xdad7cf);

    this.wallMat.uniforms.uBaseColor.value.setHex(dark ? 0x111110 : 0xf4f3ef);
    this.wallMat.uniforms.uSpotColor.value.setHex(dark ? 0x1e1d1a : 0xfffdf7);
    this.wallMat.uniforms.uVignetteColor.value.setHex(dark ? 0x0a0a09 : 0xe9e6de);

    this.ambientLight.color.setHex(dark ? 0xf5efe6 : 0xfffdf8);
    this.ambientLight.groundColor.setHex(dark ? 0x161614 : 0xdad6cc);
    this.ambientLight.intensity = dark ? 1.15 : 1.55;
    this.keyLight.intensity = dark ? 0.95 : 1.1;
    this.fillLight.intensity = dark ? 0.35 : 0.45;

    for (const frame of this.frames) {
      frame.shadowMaterial.uniforms.uColor.value.setHex(dark ? 0x050504 : 0x1f1e1c);
      frame.shadowMaterial.uniforms.uOpacity.value = dark ? 0.56 : 0.19;
      if (frame.item.kind !== "film") {
        const oldTex = frame.backMaterial.map;
        const newTex = createWoodBackTexture(frame.item.title, frame.item.seed, dark);
        frame.backMaterial.map = newTex;
        frame.backMaterial.needsUpdate = true;
        this.disposableTextures.push(newTex);
        oldTex?.dispose();
      }
    }
  };

  private handleResize = (): void => {
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    const aspect = width / Math.max(height, 1);

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    // Responsive camera distance: show focused work + neighbors on desktop, fit cleanly on mobile
    if (aspect < 0.85) {
      // Portrait mobile (e.g. 390x844): pull camera back so 2.1-unit wide frames fit comfortably
      const vFovRad = (CAMERA_FOV * Math.PI) / 180;
      const halfTanV = Math.tan(vFovRad / 2);
      const neededWidth = 2.68;
      this.cameraZ = Math.max(6.2, neededWidth / (2 * halfTanV * aspect));
    } else if (aspect < 1.35) {
      this.cameraZ = 6.0;
    } else {
      this.cameraZ = 5.45;
    }
  };

  private onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    const dominant = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const step = dominant * 0.0045;
    this.targetX = Math.max(
      this.railMinX - 0.35,
      Math.min(this.railMaxX + 0.35, this.targetX + step)
    );

    const nearest = this.findNearestFrameIndex(this.targetX);
    if (nearest !== this.focusedIndex) {
      this.focusedIndex = nearest;
      this.syncActiveFilms();
      this.emitSnapshot(true);
    }
    this.scheduleSnap();
  };

  private onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    this.pointerDown = true;
    this.pointerId = event.pointerId;
    this.dragStartX = event.clientX;
    this.dragStartY = event.clientY;
    this.dragLastX = event.clientX;
    this.dragMoved = false;
    this.dragVelocityX = 0;

    if (this.snapTimer) {
      clearTimeout(this.snapTimer);
      this.snapTimer = null;
    }
  };

  private onPointerMove = (event: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerNdc.set(nx, ny);

    if (!this.orientationActive) {
      this.tiltTargetX = Math.max(-1, Math.min(1, nx));
      this.tiltTargetY = Math.max(-1, Math.min(1, ny));
    }

    if (this.pointerDown && event.pointerId === this.pointerId) {
      const dx = event.clientX - this.dragStartX;
      const dy = event.clientY - this.dragStartY;
      if (!this.dragMoved && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
        this.dragMoved = true;
      }

      if (this.dragMoved) {
        const deltaX = event.clientX - this.dragLastX;
        this.dragLastX = event.clientX;
        const scale = this.cameraZ * 0.00145;
        this.dragVelocityX = -deltaX * scale;
        this.targetX = Math.max(
          this.railMinX - 0.35,
          Math.min(this.railMaxX + 0.35, this.targetX + this.dragVelocityX)
        );
        const nearest = this.findNearestFrameIndex(this.targetX);
        if (nearest !== this.focusedIndex) {
          this.focusedIndex = nearest;
          this.syncActiveFilms();
          this.emitSnapshot(true);
        }
      }
      return;
    }

    // Hover raycast for pointer cursor feedback
    if (event.pointerType !== "touch") {
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
      const hitIdx = hits.length > 0 ? (hits[0].object.userData.frameIndex as number) : -1;
      if (hitIdx !== this.hoveredIndex) {
        this.hoveredIndex = hitIdx;
        this.canvas.style.cursor = hitIdx >= 0 ? "pointer" : "grab";
      }
    }
  };

  private onPointerUp = (event: PointerEvent): void => {
    if (!this.pointerDown || event.pointerId !== this.pointerId) return;
    this.pointerDown = false;
    this.pointerId = -1;

    if (this.dragMoved) {
      // Apply gentle momentum and snap to nearest artwork
      this.targetX = Math.max(
        this.railMinX,
        Math.min(this.railMaxX, this.targetX + this.dragVelocityX * 6)
      );
      const nearest = this.findNearestFrameIndex(this.targetX);
      this.focusIndex(nearest);
      return;
    }

    // Clean click / tap -> Three.js Raycaster hit test
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerNdc.set(nx, ny);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    if (hits.length > 0) {
      const hitIdx = hits[0].object.userData.frameIndex as number;
      if (hitIdx === this.focusedIndex) {
        this.toggleFlip(hitIdx);
      } else {
        this.focusIndex(hitIdx);
      }
    }
  };

  private onPointerLeave = (): void => {
    this.hoveredIndex = -1;
    this.canvas.style.cursor = "grab";
    if (!this.orientationActive) {
      this.tiltTargetX = 0;
      this.tiltTargetY = 0;
    }
  };

  private onDeviceOrientation = (event: DeviceOrientationEvent): void => {
    if (event.beta === null || event.gamma === null) return;
    this.orientationActive = true;
    if (this.neutralBeta === null || this.neutralGamma === null) {
      this.neutralBeta = event.beta;
      this.neutralGamma = event.gamma;
    } else {
      // Slow recentering
      this.neutralBeta += (event.beta - this.neutralBeta) * 0.02;
      this.neutralGamma += (event.gamma - this.neutralGamma) * 0.02;
    }
    const dGamma = Math.max(-25, Math.min(25, event.gamma - this.neutralGamma));
    const dBeta = Math.max(-25, Math.min(25, event.beta - this.neutralBeta));
    this.tiltTargetX = dGamma / 25;
    this.tiltTargetY = -dBeta / 25;
  };

  private onContextLost = (event: Event): void => {
    event.preventDefault();
    this.callbacks.onContextLost();
  };

  private computeFocusedFilmControl(): FocusedFilmControl | null {
    const frame = this.frames[this.focusedIndex];
    if (!frame || frame.item.kind !== "film" || !frame.film) return null;

    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    if (width <= 0 || height <= 0) return null;

    // Project bottom-center of the focused film frame into screen coordinates
    const bottomY = frame.y - (frame.outerH * frame.currentScale) / 2 - 0.16;
    this.projVec.set(frame.x, bottomY, frame.currentZ + frame.depth / 2);
    this.projVec.project(this.camera);

    const x = (this.projVec.x * 0.5 + 0.5) * width;
    const y = (-this.projVec.y * 0.5 + 0.5) * height;
    const visible = this.projVec.z < 1 && x > 24 && x < width - 24 && y > 24 && y < height - 68;

    return {
      itemId: frame.item.id,
      title: frame.item.title,
      isPlaying: frame.film.isPlaying,
      x: Math.round(x),
      y: Math.round(y),
      visible
    };
  }

  private emitSnapshot(force = false): void {
    const flippedIds: Record<string, boolean> = {};
    for (const f of this.frames) {
      if (f.flipped) flippedIds[f.item.id] = true;
    }
    const focused = this.frames[this.focusedIndex];
    const focusedFilm = this.computeFocusedFilmControl();
    const key = `${this.focusedIndex}|${focused?.item.bay ?? 0}|${JSON.stringify(flippedIds)}|${focusedFilm?.isPlaying ?? ""}`;
    const posKey = focusedFilm ? `${focusedFilm.x},${focusedFilm.y},${focusedFilm.visible}` : "";

    if (!force && key === this.lastSnapshotKey && posKey === this.lastFilmPosKey) {
      return;
    }
    this.lastSnapshotKey = key;
    this.lastFilmPosKey = posKey;

    const snapshot: GallerySnapshot = {
      focusedIndex: this.focusedIndex,
      activeBay: focused?.item.bay ?? 0,
      flippedIds,
      focusedFilm
    };
    this.callbacks.onSnapshot(snapshot);
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;
    const ease = 1 - Math.exp(-dt * 8.5);
    const flipEase = 1 - Math.exp(-dt * 7.2);
    const tiltEase = 1 - Math.exp(-dt * 9.0);

    // Smoothly glide camera along the exhibition rail
    this.cameraX += (this.targetX - this.cameraX) * ease;
    const subtleParallaxX = this.tiltTargetX * 0.08;
    const subtleParallaxY = this.tiltTargetY * 0.04;

    this.camera.position.set(this.cameraX + subtleParallaxX, 0.02 + subtleParallaxY, this.cameraZ);
    this.camera.lookAt(this.cameraX, 0.02, 0);

    // Move wall spotlight wash smoothly with the camera
    this.wallMat.uniforms.uFocusX.value = this.cameraX;
    this.keyLight.position.set(this.cameraX + 2.2, 4.4, 5.2);

    // Update each frame's focus prominence, 3D flip, tilt, contact shadow, and edge sparkle
    for (const frame of this.frames) {
      const dist = Math.abs(frame.x - this.cameraX);
      const focusWeight = Math.max(0, 1 - dist / 2.6);
      const isHovered = frame.index === this.hoveredIndex;

      // Subtle foreground prominence for the focused frame
      const targetScale = 0.9 + 0.16 * focusWeight + (isHovered ? 0.015 : 0);
      const targetZ = 0.16 * focusWeight + (isHovered ? 0.03 : 0);
      frame.currentScale += (targetScale - frame.currentScale) * ease;
      frame.currentZ += (targetZ - frame.currentZ) * ease;

      // 3D Flip angle and wall lift so the frame rotates cleanly without clipping the wall
      frame.currentFlip += (frame.targetFlip - frame.currentFlip) * flipEase;
      const sinFlip = Math.sin(frame.currentFlip);
      const cosFlip = Math.cos(frame.currentFlip);
      const flipLift = Math.abs(sinFlip) * (frame.outerW * 0.56);

      // Tactile tilt (stronger on focused/hovered artwork)
      const tiltWeight = Math.max(focusWeight, isHovered ? 0.75 : 0.18);
      const desiredTiltY =
        this.tiltTargetX * 0.085 * tiltWeight + (isHovered && !frame.flipped ? 0.05 : 0);
      const desiredTiltX = -this.tiltTargetY * 0.065 * tiltWeight;
      frame.currentTiltX += (desiredTiltX - frame.currentTiltX) * tiltEase;
      frame.currentTiltY += (desiredTiltY - frame.currentTiltY) * tiltEase;

      frame.pivot.scale.setScalar(frame.currentScale);
      frame.pivot.position.z = frame.depth / 2 + 0.016 + frame.currentZ + flipLift;
      frame.pivot.rotation.x = frame.currentTiltX;
      frame.pivot.rotation.y = frame.currentFlip + frame.currentTiltY;

      // Update contact shadow shader uniforms
      frame.shadowMaterial.uniforms.uCosAngle.value = cosFlip;
      frame.shadowMaterial.uniforms.uSoftness.value =
        0.13 + Math.abs(sinFlip) * 0.14 + focusWeight * 0.03;
      frame.shadowMaterial.uniforms.uOffset.value.set(
        0.035 - frame.currentTiltY * 0.35,
        -0.045 - frame.currentTiltX * 0.35
      );

      // Understated interactive edge sparkle on the front upper-right corner
      const frontVisible = Math.max(0, cosFlip);
      const tiltBoost = Math.min(1, Math.hypot(this.tiltTargetX, this.tiltTargetY) * 0.45);
      const sparkleIntensity =
        focusWeight * frontVisible * (0.58 + 0.34 * tiltBoost + (isHovered ? 0.15 : 0));
      frame.sparkleMaterial.uniforms.uIntensity.value = sparkleIntensity;
      frame.sparkleMaterial.uniforms.uTime.value = elapsed;
    }

    // Update focused film overlay screen coordinates while camera glides
    if (this.frames[this.focusedIndex]?.item.kind === "film") {
      this.emitSnapshot(false);
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    if (this.snapTimer) clearTimeout(this.snapTimer);

    window.removeEventListener("resize", this.handleResize);
    this.canvas.removeEventListener("wheel", this.onWheel);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointercancel", this.onPointerUp);
    this.canvas.removeEventListener("pointerleave", this.onPointerLeave);
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    window.removeEventListener("deviceorientation", this.onDeviceOrientation);

    this.colorSchemeMql.removeEventListener("change", this.onThemeChange);
    this.themeObserver.disconnect();

    for (const frame of this.frames) {
      if (frame.film) {
        frame.film.video.removeEventListener("loadeddata", frame.film.onLoadedData);
        frame.film.video.removeEventListener("play", frame.film.onPlay);
        frame.film.video.removeEventListener("pause", frame.film.onPause);
        frame.film.video.pause();
        frame.film.video.removeAttribute("src");
        frame.film.video.load();
        frame.film.videoTexture?.dispose();
      }
      frame.frontMaterial.dispose();
      frame.backMaterial.dispose();
      frame.shadowMaterial.dispose();
      frame.sparkleMaterial.dispose();
      (frame.hitMesh.material as THREE.Material).dispose();
    }

    for (const tex of this.disposableTextures) {
      tex.dispose();
    }

    this.sharedPlaneGeo.dispose();
    this.sharedBoxGeo.dispose();
    this.frameWoodMat.dispose();
    this.matBoardMat.dispose();
    this.wallMat.dispose();
    this.floorMat.dispose();
    this.floorLineMat.dispose();
    this.renderer.dispose();
  }
}
