import * as THREE from "three";
import { createPaperSheenMaterial, createSoftShadowMaterial, createWallMaterial } from "./shaders";
import {
  createCardBackTexture,
  createHangerTopTexture,
  createTvBackPanelTexture,
  createTvHousingTopTexture,
  createWoodBackTexture,
  drawCardBackCanvas,
  drawTvBackPanelCanvas,
  drawTvHousingTopCanvas,
  drawWoodBackCanvas,
  loadImage
} from "./textures";
import type {
  GalleryItem,
  GallerySceneOptions,
  LayoutMeasurement,
  PageRect,
  SceneSnapshot
} from "./types";

const FOV_DEG = 35;

interface ThemePalette {
  isDark: boolean;
  frameHi: THREE.Color;
  frameMid: THREE.Color;
  frameLo: THREE.Color;
  woodTop: THREE.Color;
  woodLeft: THREE.Color;
  woodRight: THREE.Color;
  woodBottom: THREE.Color;
  cardEdge: THREE.Color;
  cardEdgeLit: THREE.Color;
  cardEdgeShade: THREE.Color;
  cardShadowColor: THREE.Color;
  cardShadowOpacity: number;
  frameShadowColor: THREE.Color;
  frameShadowOpacity: number;
}

function getThemePalette(isDark: boolean): ThemePalette {
  if (isDark) {
    return {
      isDark: true,
      frameHi: new THREE.Color("#57534c"),
      frameMid: new THREE.Color("#3d3a35"),
      frameLo: new THREE.Color("#282622"),
      woodTop: new THREE.Color("#b89c78"),
      woodLeft: new THREE.Color("#ac8f6b"),
      woodRight: new THREE.Color("#967a58"),
      woodBottom: new THREE.Color("#866a4a"),
      cardEdge: new THREE.Color("#cec6b6"),
      cardEdgeLit: new THREE.Color("#d9d2c4"),
      cardEdgeShade: new THREE.Color("#b9b09f"),
      cardShadowColor: new THREE.Color("#000000"),
      cardShadowOpacity: 0.5,
      frameShadowColor: new THREE.Color("#000000"),
      frameShadowOpacity: 0.72
    };
  }
  return {
    isDark: false,
    frameHi: new THREE.Color("#45413b"),
    frameMid: new THREE.Color("#2c2a26"),
    frameLo: new THREE.Color("#191816"),
    woodTop: new THREE.Color("#d6b892"),
    woodLeft: new THREE.Color("#cda97f"),
    woodRight: new THREE.Color("#b9956a"),
    woodBottom: new THREE.Color("#a98257"),
    cardEdge: new THREE.Color("#e2dacb"),
    cardEdgeLit: new THREE.Color("#ece6da"),
    cardEdgeShade: new THREE.Color("#cfc6b5"),
    cardShadowColor: new THREE.Color("#34281c"),
    cardShadowOpacity: 0.24,
    frameShadowColor: new THREE.Color("#282018"),
    frameShadowOpacity: 0.36
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeInCubic(t: number): number {
  return t * t * t;
}

function easeOutCubic(t: number): number {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function easeInOutSine(t: number): number {
  return 0.5 - 0.5 * Math.cos(Math.PI * t);
}

function detectDarkMode(): boolean {
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "dark") return true;
  if (attr === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

interface FrameActor {
  item: GalleryItem;
  root: THREE.Group;
  shadowMesh: THREE.Mesh;
  shadowMat: THREE.ShaderMaterial;
  pivot: THREE.Group;
  hitMesh: THREE.Mesh;
  tvButtonHitMesh?: THREE.Mesh;
  // Rebuilt when layout width/height changes
  contentGroup: THREE.Group;
  builtW: number;
  builtH: number;
  // Dynamic textures
  frontMediaMat: THREE.MeshBasicMaterial;
  posterTex: THREE.Texture | null;
  woodBackCanvas?: HTMLCanvasElement;
  woodBackTex?: THREE.CanvasTexture;
  tvPanelCanvas?: HTMLCanvasElement;
  tvPanelTex?: THREE.CanvasTexture;
  tvHousingCanvas?: HTMLCanvasElement;
  tvHousingTex?: THREE.CanvasTexture;
  // Video playback state (films only)
  videoEl?: HTMLVideoElement;
  videoTex?: THREE.VideoTexture;
  isPlaying: boolean;
  manuallyPaused: boolean;
  // Flip & hover animation state
  turns: number;
  currentAngle: number; // radians
  hoverAngle: number; // radians
  dragAngle: number; // radians
  isHovered: boolean;
}

export class GalleryRoomController {
  private readonly options: GallerySceneOptions;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2(-9, -9);
  private readonly textureLoader = new THREE.TextureLoader();

  // Shared geometries & textures
  private readonly unitPlane = new THREE.PlaneGeometry(1, 1);
  private readonly hangerTopTex: THREE.CanvasTexture;
  private wallLightTex: THREE.Texture;
  private wallDarkTex: THREE.Texture;
  private paperImg: HTMLImageElement | null = null;
  private plywoodImg: HTMLImageElement | null = null;
  private tvImg: HTMLImageElement | null = null;

  // Wall background
  private readonly wallMesh: THREE.Mesh;
  private readonly wallMat: THREE.ShaderMaterial;

  // Business card actor
  private readonly cardRoot = new THREE.Group();
  private readonly cardShadowMesh: THREE.Mesh;
  private readonly cardShadowMat: THREE.ShaderMaterial;
  private readonly cardTiltGroup = new THREE.Group();
  private readonly cardFlipGroup = new THREE.Group();
  private readonly cardContentGroup = new THREE.Group();
  private readonly cardHitMesh: THREE.Mesh;
  private cardFrontMat: THREE.MeshBasicMaterial;
  private cardBackCanvas: HTMLCanvasElement;
  private cardBackTex: THREE.CanvasTexture;
  private cardSheenMat: THREE.ShaderMaterial;
  private cardBuiltW = 0;
  private cardBuiltH = 0;
  private cardTurns = 0;
  private cardCurrentAngle = 0;
  private cardDragAngle = 0;

  // Intro animation state for business card
  private introActive = true;
  private introInterrupted = false;
  private introStartTime = 0;
  private introInterruptTime = 0;
  private introInterruptStartHint = 0;
  private introInterruptTargetHint = 0;
  private introInterruptStartDropY = 0;
  private introInterruptStartDropRot = 0;
  private introInterruptStartShadow = 1;

  // Tilt state
  private targetTiltX = 0;
  private targetTiltY = 0;
  private currentTiltX = 0;
  private currentTiltY = 0;
  private hasSensorTilt = false;
  private sensorNeutralBeta: number | null = null;
  private sensorNeutralGamma: number | null = null;

  // Artwork & film frame actors
  private readonly frames: FrameActor[] = [];
  private readonly hitMeshes: THREE.Object3D[] = [];
  private readonly frameByHitUuid = new Map<
    string,
    { kind: "card" | "frame" | "tv-button"; actor?: FrameActor }
  >();

  // Layout & theme state
  private palette: ThemePalette;
  private layout: LayoutMeasurement;
  private scrollY = 0;
  private isMobileViewport = false;
  private disposed = false;
  private rafId = 0;
  private lastTime = 0;

  // Pointer & swipe interaction state
  private pointerDownTarget: { kind: "card" | "frame" | "tv-button"; actor?: FrameActor } | null =
    null;
  private pointerDownPos = { x: 0, y: 0, time: 0 };
  private isSwiping = false;
  private swipeTarget: { kind: "card" | "frame"; actor?: FrameActor; width: number } | null = null;
  private lastSnapshotKey = "";

  // Observers & listeners
  private themeMedia: MediaQueryList;
  private themeObserver: MutationObserver;

  constructor(options: GallerySceneOptions) {
    this.options = options;
    this.palette = getThemePalette(detectDarkMode());
    this.layout = options.measureLayout();
    this.scrollY = window.scrollY;
    this.isMobileViewport = window.innerWidth <= 767;

    this.renderer = new THREE.WebGLRenderer({
      canvas: options.canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV_DEG, 1, 10, 10000);

    // Load seamless wall textures
    this.wallLightTex = this.loadRepeatingTexture(options.wallLightUrl);
    this.wallDarkTex = this.loadRepeatingTexture(options.wallDarkUrl);
    this.wallMat = createWallMaterial(this.wallLightTex, this.wallDarkTex);
    this.wallMat.uniforms.uIsDark.value = this.palette.isDark ? 1.0 : 0.0;
    this.wallMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.wallMat);
    this.wallMesh.frustumCulled = false;
    this.wallMesh.renderOrder = -100;
    this.scene.add(this.wallMesh);

    this.hangerTopTex = createHangerTopTexture();

    // Build Business Card
    this.cardShadowMat = createSoftShadowMaterial(
      this.palette.cardShadowColor,
      this.palette.cardShadowOpacity
    );
    this.cardShadowMesh = new THREE.Mesh(this.unitPlane, this.cardShadowMat);
    this.cardShadowMesh.renderOrder = -10;
    this.cardRoot.add(this.cardShadowMesh);

    this.cardFrontMat = new THREE.MeshBasicMaterial({ color: 0xb5739e });
    const cardFrontTex = this.textureLoader.load(options.card.frontImageUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      this.applyCoverUv(tex, 55 / 85);
      this.cardFrontMat.color.setHex(0xffffff);
      this.cardFrontMat.map = tex;
      this.cardFrontMat.needsUpdate = true;
    });
    cardFrontTex.colorSpace = THREE.SRGBColorSpace;

    const cardBackRes = createCardBackTexture(options.card, null, this.palette.isDark);
    this.cardBackCanvas = cardBackRes.canvas;
    this.cardBackTex = cardBackRes.texture;
    this.cardSheenMat = createPaperSheenMaterial();

    this.cardHitMesh = new THREE.Mesh(
      this.unitPlane,
      new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
    );
    this.cardFlipGroup.add(this.cardContentGroup);
    this.cardFlipGroup.add(this.cardHitMesh);
    this.cardTiltGroup.add(this.cardFlipGroup);
    this.cardRoot.add(this.cardTiltGroup);
    this.cardRoot.renderOrder = 20;
    this.scene.add(this.cardRoot);

    this.hitMeshes.push(this.cardHitMesh);
    this.frameByHitUuid.set(this.cardHitMesh.uuid, { kind: "card" });

    // Build Gallery Frames (6 pictures + 3 films)
    for (const item of options.items) {
      this.createFrameActor(item);
    }

    // Load raster textures (paper, plywood, tv) & fonts, then redraw CanvasTextures
    this.loadRasterTexturesAndFonts();

    // Sync camera & build initial geometry sizes
    this.updateCameraAndLayout();

    // Theme listeners
    this.themeMedia = window.matchMedia("(prefers-color-scheme: dark)");
    this.themeMedia.addEventListener("change", this.handleThemeChange);
    this.themeObserver = new MutationObserver(this.handleThemeChange);
    this.themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });

    // Event listeners
    window.addEventListener("scroll", this.handleScroll, { passive: true });
    window.addEventListener("resize", this.handleResize, { passive: true });
    window.addEventListener("pointermove", this.handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", this.handlePointerDown, { passive: true });
    window.addEventListener("pointerup", this.handlePointerUp, { passive: true });
    window.addEventListener("pointercancel", this.handlePointerCancel, { passive: true });
    window.addEventListener("keydown", this.handleKeyDown, { passive: true });
    window.addEventListener("wheel", this.handleWheel, { passive: true });
    window.addEventListener("deviceorientation", this.handleDeviceOrientation, { passive: true });
    options.canvas.addEventListener("webglcontextlost", this.handleContextLost, false);

    this.introStartTime = performance.now();
    this.lastTime = this.introStartTime;
    this.emitSnapshot();
    this.tick(this.lastTime);
  }

  private loadRepeatingTexture(url: string): THREE.Texture {
    const tex = this.textureLoader.load(url);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.NoColorSpace;
    return tex;
  }

  private applyCoverUv(tex: THREE.Texture, targetAspect: number): void {
    const img = tex.image as { width?: number; height?: number } | undefined;
    if (!img || !img.width || !img.height) return;
    const imgAspect = img.width / img.height;
    if (imgAspect > targetAspect) {
      const scaleX = targetAspect / imgAspect;
      tex.repeat.set(scaleX, 1);
      tex.offset.set((1 - scaleX) * 0.5, 0);
    } else {
      const scaleY = imgAspect / targetAspect;
      tex.repeat.set(1, scaleY);
      tex.offset.set(0, (1 - scaleY) * 0.5);
    }
    tex.needsUpdate = true;
  }

  private async loadRasterTexturesAndFonts(): Promise<void> {
    const [paper, plywood, tv] = await Promise.all([
      loadImage(this.options.paperTextureUrl).catch(() => null),
      loadImage(this.options.plywoodTextureUrl).catch(() => null),
      loadImage(this.options.tvTextureUrl).catch(() => null)
    ]);
    if (this.disposed) return;

    this.paperImg = paper;
    this.plywoodImg = plywood;
    this.tvImg = tv;
    this.redrawAllProceduralTextures();

    // Redraw again once Reforma1969 font is guaranteed loaded
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready.catch(() => {});
      if (!this.disposed) {
        this.redrawAllProceduralTextures();
      }
    }
  }

  private redrawAllProceduralTextures(): void {
    drawCardBackCanvas(this.cardBackCanvas, this.options.card, this.paperImg, this.palette.isDark);
    this.cardBackTex.needsUpdate = true;

    for (const actor of this.frames) {
      if (actor.item.kind === "picture" && actor.woodBackCanvas && actor.woodBackTex) {
        drawWoodBackCanvas(
          actor.woodBackCanvas,
          actor.item.title,
          actor.item.seed,
          actor.item.frameRatio ?? actor.item.aspectRatio,
          this.plywoodImg,
          this.palette.isDark
        );
        actor.woodBackTex.needsUpdate = true;
      } else if (actor.item.kind === "film") {
        if (actor.tvPanelCanvas && actor.tvPanelTex) {
          drawTvBackPanelCanvas(actor.tvPanelCanvas, this.tvImg);
          actor.tvPanelTex.needsUpdate = true;
        }
        if (actor.tvHousingCanvas && actor.tvHousingTex) {
          drawTvHousingTopCanvas(
            actor.tvHousingCanvas,
            actor.item.title,
            actor.isPlaying,
            this.options.playLabel,
            this.options.pauseLabel,
            this.tvImg
          );
          actor.tvHousingTex.needsUpdate = true;
        }
      }
    }
  }

  private createFrameActor(item: GalleryItem): void {
    const root = new THREE.Group();
    const shadowMat = createSoftShadowMaterial(
      this.palette.frameShadowColor,
      this.palette.frameShadowOpacity
    );
    const shadowMesh = new THREE.Mesh(this.unitPlane, shadowMat);
    shadowMesh.renderOrder = -10;
    root.add(shadowMesh);

    const pivot = new THREE.Group();
    const contentGroup = new THREE.Group();
    pivot.add(contentGroup);

    const hitMesh = new THREE.Mesh(
      this.unitPlane,
      new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
    );
    pivot.add(hitMesh);

    const frontMediaMat = new THREE.MeshBasicMaterial({
      color: item.kind === "film" ? 0x0d0d0c : 0xf2f0ea
    });

    const actor: FrameActor = {
      item,
      root,
      shadowMesh,
      shadowMat,
      pivot,
      hitMesh,
      contentGroup,
      builtW: 0,
      builtH: 0,
      frontMediaMat,
      posterTex: null,
      isPlaying: false,
      manuallyPaused: false,
      turns: 0,
      currentAngle: 0,
      hoverAngle: 0,
      dragAngle: 0,
      isHovered: false
    };

    const posterTex = this.textureLoader.load(item.imageUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      actor.posterTex = tex;
      if (!actor.isPlaying) {
        actor.frontMediaMat.color.setHex(0xffffff);
        actor.frontMediaMat.map = tex;
        actor.frontMediaMat.needsUpdate = true;
      }
    });
    posterTex.colorSpace = THREE.SRGBColorSpace;
    actor.posterTex = posterTex;

    if (item.kind === "picture") {
      const wood = createWoodBackTexture(
        item.title,
        item.seed,
        item.frameRatio ?? item.aspectRatio,
        this.plywoodImg,
        this.palette.isDark
      );
      actor.woodBackCanvas = wood.canvas;
      actor.woodBackTex = wood.texture;
    } else {
      const panel = createTvBackPanelTexture(this.tvImg);
      actor.tvPanelCanvas = panel.canvas;
      actor.tvPanelTex = panel.texture;

      const housing = createTvHousingTopTexture(
        item.title,
        false,
        this.options.playLabel,
        this.options.pauseLabel,
        this.tvImg
      );
      actor.tvHousingCanvas = housing.canvas;
      actor.tvHousingTex = housing.texture;

      // Dedicated raycast target for the Play/Pause button on the TV housing back
      const btnHit = new THREE.Mesh(
        this.unitPlane,
        new THREE.MeshBasicMaterial({ visible: false, side: THREE.FrontSide })
      );
      actor.tvButtonHitMesh = btnHit;
      pivot.add(btnHit);
      this.hitMeshes.push(btnHit);
      this.frameByHitUuid.set(btnHit.uuid, { kind: "tv-button", actor });
    }

    root.add(pivot);
    this.scene.add(root);
    this.frames.push(actor);
    this.hitMeshes.push(hitMesh);
    this.frameByHitUuid.set(hitMesh.uuid, { kind: "frame", actor });
  }

  private rebuildCardGeometry(width: number, height: number): void {
    if (Math.abs(width - this.cardBuiltW) < 0.5 && Math.abs(height - this.cardBuiltH) < 0.5) {
      return;
    }
    this.cardBuiltW = width;
    this.cardBuiltH = height;

    this.clearGroup(this.cardContentGroup);

    const depth = clamp(width * 0.008, 2, 4);
    const halfD = depth * 0.5;

    // Front face (artwork)
    const frontMesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), this.cardFrontMat);
    frontMesh.position.z = halfD;
    this.cardContentGroup.add(frontMesh);

    // Back face (paper contact details)
    const backMat = new THREE.MeshBasicMaterial({ map: this.cardBackTex });
    const backMesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), backMat);
    backMesh.rotation.y = Math.PI;
    backMesh.position.z = -halfD;
    this.cardContentGroup.add(backMesh);

    // Subtle sheen overlay on back face
    const sheenMesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), this.cardSheenMat);
    sheenMesh.rotation.y = Math.PI;
    sheenMesh.position.z = -halfD - 0.15;
    this.cardContentGroup.add(sheenMesh);

    // 4 cream edges for real ~0.4mm thickness
    const topMat = new THREE.MeshBasicMaterial({ color: this.palette.cardEdgeLit });
    const bottomMat = new THREE.MeshBasicMaterial({ color: this.palette.cardEdgeShade });
    const sideMat = new THREE.MeshBasicMaterial({ color: this.palette.cardEdge });

    const topEdge = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), topMat);
    topEdge.rotation.x = -Math.PI / 2;
    topEdge.position.y = height * 0.5;
    this.cardContentGroup.add(topEdge);

    const bottomEdge = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), bottomMat);
    bottomEdge.rotation.x = Math.PI / 2;
    bottomEdge.position.y = -height * 0.5;
    this.cardContentGroup.add(bottomEdge);

    const leftEdge = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), sideMat);
    leftEdge.rotation.y = -Math.PI / 2;
    leftEdge.position.x = -width * 0.5;
    this.cardContentGroup.add(leftEdge);

    const rightEdge = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), sideMat);
    rightEdge.rotation.y = Math.PI / 2;
    rightEdge.position.x = width * 0.5;
    this.cardContentGroup.add(rightEdge);

    // Hit mesh & shadow plane sizing
    this.cardHitMesh.scale.set(width, height, 1);
    this.cardShadowMesh.scale.set(width + 56, height + 56, 1);
  }

  private rebuildFrameGeometry(actor: FrameActor, width: number, height: number): void {
    if (Math.abs(width - actor.builtW) < 0.5 && Math.abs(height - actor.builtH) < 0.5) {
      return;
    }
    actor.builtW = width;
    actor.builtH = height;

    this.clearGroup(actor.contentGroup);

    const frameW = clamp(width * 0.016, 4, 9);
    const frameDepth = clamp(width * 0.03, 6, 16);
    const halfD = frameDepth * 0.5;

    const hiMat = new THREE.MeshBasicMaterial({ color: this.palette.frameHi });
    const midMat = new THREE.MeshBasicMaterial({ color: this.palette.frameMid });
    const loMat = new THREE.MeshBasicMaterial({ color: this.palette.frameLo });

    // Front 4 moulding bars (matching CSS border-top/left/right/bottom)
    const addBar = (
      w: number,
      h: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material,
      rotY = 0
    ) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      actor.contentGroup.add(m);
    };

    // Outer front moulding rails
    addBar(width, frameW, 0, height * 0.5 - frameW * 0.5, halfD + 0.1, hiMat);
    addBar(width, frameW, 0, -height * 0.5 + frameW * 0.5, halfD + 0.1, loMat);
    addBar(frameW, height - frameW * 2, -width * 0.5 + frameW * 0.5, 0, halfD + 0.1, midMat);
    addBar(frameW, height - frameW * 2, width * 0.5 - frameW * 0.5, 0, halfD + 0.1, midMat);

    // Side edges of the 3D frame (left, right, top, bottom)
    const sideColor =
      actor.item.kind === "film" ? new THREE.Color("#19191b") : this.palette.frameMid;
    const edgeMat = new THREE.MeshBasicMaterial({ color: sideColor });

    const leftSide = new THREE.Mesh(new THREE.PlaneGeometry(frameDepth, height), edgeMat);
    leftSide.rotation.y = -Math.PI / 2;
    leftSide.position.x = -width * 0.5;
    actor.contentGroup.add(leftSide);

    const rightSide = new THREE.Mesh(new THREE.PlaneGeometry(frameDepth, height), edgeMat);
    rightSide.rotation.y = Math.PI / 2;
    rightSide.position.x = width * 0.5;
    actor.contentGroup.add(rightSide);

    const topSide = new THREE.Mesh(new THREE.PlaneGeometry(width, frameDepth), hiMat);
    topSide.rotation.x = -Math.PI / 2;
    topSide.position.y = height * 0.5;
    actor.contentGroup.add(topSide);

    const bottomSide = new THREE.Mesh(new THREE.PlaneGeometry(width, frameDepth), loMat);
    bottomSide.rotation.x = Math.PI / 2;
    bottomSide.position.y = -height * 0.5;
    actor.contentGroup.add(bottomSide);

    // Inner front area inside moulding
    const innerW = Math.max(10, width - frameW * 2);
    const innerH = Math.max(10, height - frameW * 2);

    if (actor.item.kind === "picture") {
      // White passe-partout mat (#fdfcf9 in both light and dark modes)
      const matBg = new THREE.Mesh(
        new THREE.PlaneGeometry(innerW, innerH),
        new THREE.MeshBasicMaterial({ color: 0xfdfcf9 })
      );
      matBg.position.z = halfD - 0.1;
      actor.contentGroup.add(matBg);

      // Mat padding: prints get wider mats, bottom is 1.15x
      const matW =
        actor.item.group === "print" ? clamp(width * 0.095, 16, 44) : clamp(width * 0.07, 14, 40);
      const matTop = matW;
      const matBottom = matW * 1.15;

      const winW = Math.max(10, innerW - matW * 2);
      const winH = Math.max(10, innerH - matTop - matBottom);
      const winCenterY = (matBottom - matTop) * 0.5;

      // Fit artwork inside mat window preserving natural aspectRatio
      let artW = winW;
      let artH = artW / actor.item.aspectRatio;
      if (artH > winH) {
        artH = winH;
        artW = artH * actor.item.aspectRatio;
      }

      // 1px #e4dfd4 mat-core bevel around artwork
      const coreMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(artW + 2, artH + 2),
        new THREE.MeshBasicMaterial({ color: 0xe4dfd4 })
      );
      coreMesh.position.set(0, winCenterY, halfD + 0.02);
      actor.contentGroup.add(coreMesh);

      // Artwork media plane
      const artMesh = new THREE.Mesh(new THREE.PlaneGeometry(artW, artH), actor.frontMediaMat);
      artMesh.position.set(0, winCenterY, halfD + 0.12);
      actor.contentGroup.add(artMesh);

      // --- WOOD BACK ---
      const backRim = frameW * 2.6;
      const wTop = new THREE.MeshBasicMaterial({ color: this.palette.woodTop });
      const wLeft = new THREE.MeshBasicMaterial({ color: this.palette.woodLeft });
      const wRight = new THREE.MeshBasicMaterial({ color: this.palette.woodRight });
      const wBot = new THREE.MeshBasicMaterial({ color: this.palette.woodBottom });

      // Raw-wood back rim rails (facing -Z, rotated Math.PI around Y)
      addBar(width, backRim, 0, height * 0.5 - backRim * 0.5, -halfD - 0.1, wTop, Math.PI);
      addBar(width, backRim, 0, -height * 0.5 + backRim * 0.5, -halfD - 0.1, wBot, Math.PI);
      // Note: rotated PI around Y swaps left/right in local X
      addBar(
        backRim,
        height - backRim * 2,
        width * 0.5 - backRim * 0.5,
        0,
        -halfD - 0.1,
        wLeft,
        Math.PI
      );
      addBar(
        backRim,
        height - backRim * 2,
        -width * 0.5 + backRim * 0.5,
        0,
        -halfD - 0.1,
        wRight,
        Math.PI
      );

      // Recessed birch plywood backing inside rim
      const plyW = Math.max(10, width - backRim * 2);
      const plyH = Math.max(10, height - backRim * 2);
      const plyMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(plyW, plyH),
        new THREE.MeshBasicMaterial({ map: actor.woodBackTex })
      );
      plyMesh.rotation.y = Math.PI;
      plyMesh.position.z = -halfD;
      actor.contentGroup.add(plyMesh);

      // Real 3D raised sawtooth hanger protruding off the plywood back (top 7%)
      const hangerW = clamp(width * 0.15, 28, 52);
      const hangerH = clamp(width * 0.02, 6, 10);
      const hangerDepth = clamp(width * 0.011, 3, 7);
      const hangerY = plyH * 0.5 - plyH * 0.07 - hangerH * 0.5;
      const hangerBox = new THREE.Mesh(new THREE.BoxGeometry(hangerW, hangerH, hangerDepth), [
        new THREE.MeshBasicMaterial({ color: 0x9d9991 }), // +X
        new THREE.MeshBasicMaterial({ color: 0x6f6b64 }), // -X
        new THREE.MeshBasicMaterial({ color: 0xc4c0b8 }), // +Y (top)
        new THREE.MeshBasicMaterial({ color: 0x57534c }), // -Y (bottom)
        new THREE.MeshBasicMaterial({ color: 0x57534c }), // +Z (hidden against board)
        new THREE.MeshBasicMaterial({ map: this.hangerTopTex }) // -Z (visible back top)
      ]);
      hangerBox.position.set(0, hangerY, -halfD - hangerDepth * 0.5);
      actor.contentGroup.add(hangerBox);
    } else {
      // --- FILM FRONT (0px mat, dark screen) ---
      const mediaMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(innerW, innerH),
        actor.frontMediaMat
      );
      mediaMesh.position.z = halfD + 0.05;
      actor.contentGroup.add(mediaMesh);

      // --- TELEVISION BACK ---
      const backRim = frameW * 1.7;
      const tvTop = new THREE.MeshBasicMaterial({ color: 0x2c2c30 });
      const tvLeft = new THREE.MeshBasicMaterial({ color: 0x222225 });
      const tvRight = new THREE.MeshBasicMaterial({ color: 0x141416 });
      const tvBot = new THREE.MeshBasicMaterial({ color: 0x0d0d0f });

      addBar(width, backRim, 0, height * 0.5 - backRim * 0.5, -halfD - 0.1, tvTop, Math.PI);
      addBar(width, backRim, 0, -height * 0.5 + backRim * 0.5, -halfD - 0.1, tvBot, Math.PI);
      addBar(
        backRim,
        height - backRim * 2,
        width * 0.5 - backRim * 0.5,
        0,
        -halfD - 0.1,
        tvLeft,
        Math.PI
      );
      addBar(
        backRim,
        height - backRim * 2,
        -width * 0.5 + backRim * 0.5,
        0,
        -halfD - 0.1,
        tvRight,
        Math.PI
      );

      // Matte black plastic back panel
      const panelW = Math.max(10, width - backRim * 2);
      const panelH = Math.max(10, height - backRim * 2);
      const panelMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(panelW, panelH),
        new THREE.MeshBasicMaterial({ map: actor.tvPanelTex })
      );
      panelMesh.rotation.y = Math.PI;
      panelMesh.position.z = -halfD;
      actor.contentGroup.add(panelMesh);

      // Real 3D raised rear TV housing box (inset: 14% 15% 12%)
      const housingW = panelW * 0.7;
      const housingH = panelH * 0.74;
      const housingDepth = clamp(width * 0.022, 6, 14);
      const housingY = panelH * (0.12 - 0.14) * 0.5;
      const housingBox = new THREE.Mesh(new THREE.BoxGeometry(housingW, housingH, housingDepth), [
        new THREE.MeshBasicMaterial({ color: 0x2a2a2e }), // +X
        new THREE.MeshBasicMaterial({ color: 0x1b1b1e }), // -X
        new THREE.MeshBasicMaterial({ color: 0x3b3b40 }), // +Y (top wall)
        new THREE.MeshBasicMaterial({ color: 0x121214 }), // -Y (bottom wall)
        new THREE.MeshBasicMaterial({ color: 0x19191b }), // +Z (against panel)
        new THREE.MeshBasicMaterial({ map: actor.tvHousingTex }) // -Z (visible back top)
      ]);
      housingBox.position.set(0, housingY, -halfD - housingDepth * 0.5);
      actor.contentGroup.add(housingBox);

      // Position invisible raycast hit plane directly over the Play/Pause button on the TV housing
      if (actor.tvButtonHitMesh) {
        const btnW = housingW * 0.28;
        const btnH = housingH * 0.16;
        actor.tvButtonHitMesh.scale.set(btnW, btnH, 1);
        actor.tvButtonHitMesh.rotation.y = Math.PI;
        // On the flipped back face (looking at -Z), visual right (93% X) is negative local X
        const btnLocalX = -(housingW * 0.5 - housingW * 0.07 - btnW * 0.5);
        const btnLocalY = housingY - housingH * 0.5 + housingH * 0.29;
        actor.tvButtonHitMesh.position.set(btnLocalX, btnLocalY, -halfD - housingDepth - 0.5);
      }
    }

    actor.hitMesh.scale.set(width, height, 1);
    actor.shadowMesh.scale.set(width + 36, height + 48, 1);
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of mats) {
          // Don't dispose shared/persistent materials
          if (
            mat !== this.cardFrontMat &&
            mat !== this.cardSheenMat &&
            !this.frames.some((f) => f.frontMediaMat === mat)
          ) {
            mat.dispose();
          }
        }
      }
    }
  }

  public updateCameraAndLayout(): void {
    if (this.disposed) return;
    this.layout = this.options.measureLayout();
    const { viewportWidth: vw, viewportHeight: vh } = this.layout;
    if (vw <= 0 || vh <= 0) return;

    this.isMobileViewport = vw <= 767;
    this.renderer.setSize(vw, vh, false);

    const fovRad = (FOV_DEG * Math.PI) / 180;
    const cameraZ = vh / (2 * Math.tan(fovRad / 2));
    this.camera.aspect = vw / vh;
    this.camera.near = 10;
    this.camera.far = cameraZ * 4;
    this.camera.position.set(0, 0, cameraZ);
    this.camera.updateProjectionMatrix();

    this.wallMat.uniforms.uResolution.value.set(vw, vh);
    this.wallMat.uniforms.uZoomOriginY.value = this.layout.heroFrameCenterPageY;

    if (this.layout.card) {
      this.rebuildCardGeometry(this.layout.card.width, this.layout.card.height);
    }

    for (const actor of this.frames) {
      const rect = this.layout.items[actor.item.id];
      if (rect && rect.width > 0 && rect.height > 0) {
        this.rebuildFrameGeometry(actor, rect.width, rect.height);
      }
    }
  }

  public flipCard(direction: 1 | -1 = 1): void {
    this.interruptIntro();
    this.cardTurns += direction;
    this.emitSnapshot();
  }

  public flipItem(id: string, direction: 1 | -1 = 1): void {
    const actor = this.frames.find((f) => f.item.id === id);
    if (!actor) return;
    actor.turns += direction;
    this.emitSnapshot();
  }

  public toggleFilmPlayback(id: string): void {
    const actor = this.frames.find((f) => f.item.id === id && f.item.kind === "film");
    if (!actor) return;
    if (actor.isPlaying) {
      actor.manuallyPaused = true;
      this.pauseFilmActor(actor);
    } else {
      actor.manuallyPaused = false;
      // Pause any other playing film so only one plays at a time
      for (const other of this.frames) {
        if (other !== actor && other.isPlaying) {
          this.pauseFilmActor(other);
        }
      }
      this.playFilmActor(actor);
    }
    this.emitSnapshot();
  }

  private playFilmActor(actor: FrameActor): void {
    if (actor.item.kind !== "film" || !actor.item.videoUrl) return;
    const targetSrc =
      this.isMobileViewport && actor.item.mobileVideoUrl
        ? actor.item.mobileVideoUrl
        : actor.item.videoUrl;

    if (!actor.videoEl) {
      const video = document.createElement("video");
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.crossOrigin = "anonymous";
      video.preload = "auto";
      video.src = targetSrc;
      actor.videoEl = video;

      const vtex = new THREE.VideoTexture(video);
      vtex.colorSpace = THREE.SRGBColorSpace;
      vtex.minFilter = THREE.LinearFilter;
      vtex.magFilter = THREE.LinearFilter;
      actor.videoTex = vtex;
    } else if (actor.videoEl.src !== new URL(targetSrc, window.location.href).href) {
      actor.videoEl.src = targetSrc;
    }

    actor.isPlaying = true;
    actor.videoEl.play().catch(() => {});
    if (actor.videoTex) {
      actor.frontMediaMat.color.setHex(0xffffff);
      actor.frontMediaMat.map = actor.videoTex;
      actor.frontMediaMat.needsUpdate = true;
    }
    this.redrawTvHousing(actor);
  }

  private pauseFilmActor(actor: FrameActor): void {
    if (!actor.isPlaying) return;
    actor.isPlaying = false;
    actor.videoEl?.pause();
    this.redrawTvHousing(actor);
  }

  private redrawTvHousing(actor: FrameActor): void {
    if (!actor.tvHousingCanvas || !actor.tvHousingTex) return;
    drawTvHousingTopCanvas(
      actor.tvHousingCanvas,
      actor.item.title,
      actor.isPlaying,
      this.options.playLabel,
      this.options.pauseLabel,
      this.tvImg
    );
    actor.tvHousingTex.needsUpdate = true;
  }

  private updateVideoBudget(): void {
    const vh = this.layout.viewportHeight || window.innerHeight;
    let bestActor: FrameActor | null = null;
    let bestRatio = 0;

    for (const actor of this.frames) {
      if (actor.item.kind !== "film") continue;
      const rect = this.layout.items[actor.item.id];
      if (!rect || rect.height <= 0) continue;

      const top = rect.pageY - rect.height * 0.5 - this.scrollY;
      const bottom = rect.pageY + rect.height * 0.5 - this.scrollY;
      const visibleH = Math.max(0, Math.min(vh, bottom) - Math.max(0, top));
      const ratio = visibleH / rect.height;

      if (ratio >= 0.25 && !actor.manuallyPaused && ratio > bestRatio) {
        bestRatio = ratio;
        bestActor = actor;
      } else if (ratio < 0.05 && actor.isPlaying) {
        this.pauseFilmActor(actor);
      }
    }

    if (bestActor && !bestActor.isPlaying) {
      for (const other of this.frames) {
        if (other !== bestActor && other.isPlaying) {
          this.pauseFilmActor(other);
        }
      }
      this.playFilmActor(bestActor);
      this.emitSnapshot();
    }
  }

  private interruptIntro(): void {
    if (!this.introActive || this.introInterrupted) return;
    const now = performance.now();
    const state = this.evaluateIntro(now);
    this.introInterrupted = true;
    this.introInterruptTime = now;
    this.introInterruptStartHint = state.hintAngle;
    this.introInterruptTargetHint = state.hintAngle > Math.PI ? Math.PI * 2 : 0;
    this.introInterruptStartDropY = state.dropY;
    this.introInterruptStartDropRot = state.dropRotZ;
    this.introInterruptStartShadow = state.shadowOpacity;
  }

  private evaluateIntro(now: number): {
    dropY: number;
    dropRotZ: number;
    hintAngle: number;
    shadowOpacity: number;
  } {
    if (!this.introActive) {
      return { dropY: 0, dropRotZ: 0, hintAngle: 0, shadowOpacity: 1 };
    }

    const vh = this.layout.viewportHeight || 800;
    const cardH = this.cardBuiltH || 400;

    if (this.introInterrupted) {
      const t = clamp((now - this.introInterruptTime) / 350, 0, 1);
      const e = easeOutCubic(t);
      if (t >= 1) this.introActive = false;
      return {
        dropY: this.introInterruptStartDropY * (1 - e),
        dropRotZ: this.introInterruptStartDropRot * (1 - e),
        hintAngle:
          this.introInterruptStartHint +
          (this.introInterruptTargetHint - this.introInterruptStartHint) * e,
        shadowOpacity: this.introInterruptStartShadow + (1 - this.introInterruptStartShadow) * e
      };
    }

    const elapsedSec = (now - this.introStartTime) / 1000;

    // card-drop: 0.15s delay, 0.95s duration
    const dropT = clamp((elapsedSec - 0.15) / 0.95, 0, 1);
    const dropEase = easeOutCubic(dropT);
    const dropY = (1 - dropEase) * (vh + cardH);
    const dropRotZ = (1 - dropEase) * ((7 * Math.PI) / 180);
    const shadowOpacity = clamp(Math.pow(dropT, 1.4), 0, 1);

    // card-peek: 0.6s delay, 2.8s duration (0 -> 170deg -> 190deg -> 360deg)
    const peekT = clamp((elapsedSec - 0.6) / 2.8, 0, 1);
    let hintDeg: number;
    if (peekT <= 0.4) {
      const u = peekT / 0.4;
      hintDeg = 170 * easeInOutSine(u);
    } else if (peekT <= 0.6) {
      const u = (peekT - 0.4) / 0.2;
      hintDeg = 170 + 20 * u;
    } else {
      const u = (peekT - 0.6) / 0.4;
      hintDeg = 190 + 170 * easeInOutSine(u);
    }

    if (elapsedSec >= 3.45) {
      this.introActive = false;
      return { dropY: 0, dropRotZ: 0, hintAngle: 0, shadowOpacity: 1 };
    }

    return {
      dropY,
      dropRotZ,
      hintAngle: (hintDeg * Math.PI) / 180,
      shadowOpacity
    };
  }

  private emitSnapshot(): void {
    const cardFlipped = ((this.cardTurns % 2) + 2) % 2 === 1;
    const flippedIds: Record<string, boolean> = {};
    const playingFilmIds: Record<string, boolean> = {};
    for (const actor of this.frames) {
      flippedIds[actor.item.id] = ((actor.turns % 2) + 2) % 2 === 1;
      if (actor.item.kind === "film") {
        playingFilmIds[actor.item.id] = actor.isPlaying;
      }
    }
    const key = JSON.stringify({ cardFlipped, flippedIds, playingFilmIds });
    if (key === this.lastSnapshotKey) return;
    this.lastSnapshotKey = key;
    const snapshot: SceneSnapshot = { cardFlipped, flippedIds, playingFilmIds };
    this.options.onStateChange?.(snapshot);
  }

  private tick = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.tick);

    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    const vh = this.layout.viewportHeight || window.innerHeight || 800;
    this.scrollY = window.scrollY;
    const scrollProgress = clamp(this.scrollY / vh, 0, 1);

    // Hero approach zoom (1/1.4 -> 1) shared by wall & hero painting
    const approachZoom = 1 / 1.4 + (1 - 1 / 1.4) * easeInOutSine(scrollProgress);
    this.wallMat.uniforms.uScrollY.value = this.scrollY;
    this.wallMat.uniforms.uZoom.value = approachZoom;

    // Smooth tilt interpolation
    const tiltLerp = 1 - Math.exp(-10 * dt);
    this.currentTiltX += (this.targetTiltX - this.currentTiltX) * tiltLerp;
    this.currentTiltY += (this.targetTiltY - this.currentTiltY) * tiltLerp;

    // --- Update Business Card ---
    const intro = this.evaluateIntro(now);
    const targetCardAngle = this.cardTurns * Math.PI + this.cardDragAngle;
    const cardLerp = 1 - Math.exp(-(this.isSwiping ? 24 : 8) * dt);
    this.cardCurrentAngle += (targetCardAngle - this.cardCurrentAngle) * cardLerp;

    const totalCardAngle = this.cardCurrentAngle + intro.hintAngle;
    const throwT = clamp(scrollProgress / 0.85, 0, 1);
    const cardH = this.cardBuiltH || 400;
    const throwY = easeInCubic(throwT) * (vh * 0.5 + cardH);
    const throwRotZ = easeInCubic(throwT) * ((7 * Math.PI) / 180);
    const throwScale = 1 - easeInOutSine(throwT) * 0.45;

    // Sticky card stays centered while scrollProgress <= 1, thrown upward out of view
    const cardBaseY = this.scrollY > vh ? this.scrollY - vh : 0;
    this.cardRoot.position.set(0, cardBaseY + throwY + intro.dropY, 40);
    this.cardRoot.rotation.z = throwRotZ + intro.dropRotZ;
    this.cardRoot.scale.setScalar(throwScale);
    this.cardRoot.visible = throwT < 0.99;

    this.cardTiltGroup.rotation.x = this.currentTiltX;
    this.cardTiltGroup.rotation.y = this.currentTiltY;
    this.cardFlipGroup.rotation.y = totalCardAngle;

    // Paper sheen drift
    const normTiltX = clamp(this.currentTiltY / ((10 * Math.PI) / 180), -1, 1);
    const normTiltY = clamp(-this.currentTiltX / ((10 * Math.PI) / 180), -1, 1);
    this.cardSheenMat.uniforms.uOffset.value.set(-normTiltX * 0.18, normTiltY * 0.18);

    // Card drop shadow (narrows with |cos|, shifts with tilt, fades in on drop)
    const cardCos = Math.max(Math.abs(Math.cos(totalCardAngle)), 0.06);
    this.cardShadowMesh.position.set(-normTiltX * 12, -24 + normTiltY * 8, -14);
    this.cardShadowMesh.scale.x = (this.cardBuiltW + 56) * cardCos;
    this.cardShadowMat.uniforms.uOpacity.value =
      this.palette.cardShadowOpacity * intro.shadowOpacity;

    // --- Update Gallery Frames (6 pictures + 3 films) ---
    const frameLerp = 1 - Math.exp(-(this.isSwiping ? 24 : 8) * dt);
    const hoverLerp = 1 - Math.exp(-10 * dt);

    for (const actor of this.frames) {
      const rect: PageRect | undefined = this.layout.items[actor.item.id];
      if (!rect || rect.width <= 0 || rect.height <= 0) {
        actor.root.visible = false;
        continue;
      }

      const worldX = rect.pageX;
      const worldY = vh * 0.5 - (rect.pageY - this.scrollY);
      const isVisible = Math.abs(worldY) < vh * 1.4 + rect.height;
      actor.root.visible = isVisible;
      if (!isVisible) continue;

      const targetAngle = actor.turns * Math.PI + actor.dragAngle;
      actor.currentAngle += (targetAngle - actor.currentAngle) * frameLerp;

      const targetHover = actor.isHovered && !this.isSwiping ? (7 * Math.PI) / 180 : 0;
      actor.hoverAngle += (targetHover - actor.hoverAngle) * hoverLerp;

      const totalAngle = actor.currentAngle + actor.hoverAngle;
      const lift = Math.abs(Math.sin(totalAngle));
      const facing = Math.max(Math.abs(Math.cos(totalAngle)), 0.08);
      const liftHeight = clamp(rect.width * 0.03, 8, 24);
      const frameDepth = clamp(rect.width * 0.03, 6, 16);

      actor.root.position.set(worldX, worldY, 0);
      if (actor.item.group === "hero") {
        actor.root.scale.setScalar(approachZoom);
      } else {
        actor.root.scale.setScalar(1);
      }

      actor.pivot.position.z = frameDepth * 0.5 + lift * (rect.width * 0.5 + liftHeight);
      actor.pivot.rotation.y = totalAngle;

      // Dynamic wall shadow: drops down, narrows with |cos|, spreads & softens with lift
      actor.shadowMesh.position.set(0, -(6 + lift * 16), -4);
      actor.shadowMesh.scale.x = (rect.width + 36) * facing * (1 + lift * 0.1);
      actor.shadowMesh.scale.y = (rect.height + 48) * (1 + lift * 0.08);
      actor.shadowMat.uniforms.uOpacity.value = this.palette.frameShadowOpacity * (1 - lift * 0.28);

      // Keep TV button raycast mesh active only when flipped to back
      if (actor.tvButtonHitMesh) {
        const isFlipped = ((actor.turns % 2) + 2) % 2 === 1;
        actor.tvButtonHitMesh.visible = isFlipped;
      }
    }

    this.updateVideoBudget();
    this.renderer.render(this.scene, this.camera);
  };

  private hitTest(
    clientX: number,
    clientY: number
  ): {
    kind: "card" | "frame" | "tv-button";
    actor?: FrameActor;
  } | null {
    const rect = this.options.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    for (const hit of hits) {
      const entry = this.frameByHitUuid.get(hit.object.uuid);
      if (!entry) continue;
      if (entry.kind === "card" && !this.cardRoot.visible) continue;
      if (entry.kind === "tv-button" && entry.actor) {
        const isFlipped = ((entry.actor.turns % 2) + 2) % 2 === 1;
        if (!isFlipped) continue;
      }
      return entry;
    }
    return null;
  }

  private handleScroll = (): void => {
    this.scrollY = window.scrollY;
    if (this.scrollY > 4) {
      this.interruptIntro();
    }
  };

  private handleResize = (): void => {
    this.updateCameraAndLayout();
  };

  private handleThemeChange = (): void => {
    const isDark = detectDarkMode();
    if (isDark === this.palette.isDark) return;
    this.palette = getThemePalette(isDark);
    this.wallMat.uniforms.uIsDark.value = isDark ? 1.0 : 0.0;
    this.cardShadowMat.uniforms.uColor.value.copy(this.palette.cardShadowColor);
    for (const actor of this.frames) {
      actor.shadowMat.uniforms.uColor.value.copy(this.palette.frameShadowColor);
      actor.builtW = 0; // force frame moulding/wood rim color rebuild
    }
    this.cardBuiltW = 0;
    this.redrawAllProceduralTextures();
    this.updateCameraAndLayout();
  };

  private handlePointerMove = (event: PointerEvent): void => {
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;

    // Pointer tilt for business card (unless deviceorientation took over)
    if (!this.hasSensorTilt && event.pointerType !== "touch") {
      const nx = clamp((event.clientX / vw) * 2 - 1, -1, 1);
      const ny = clamp((event.clientY / vh) * 2 - 1, -1, 1);
      const maxTilt = (10 * Math.PI) / 180;
      this.targetTiltY = nx * maxTilt;
      this.targetTiltX = -ny * maxTilt;
    }

    // Active horizontal swipe drag
    if (this.swipeTarget && event.pointerType === "touch") {
      const dx = event.clientX - this.pointerDownPos.x;
      const dy = event.clientY - this.pointerDownPos.y;
      if (!this.isSwiping && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        this.isSwiping = true;
      }
      if (this.isSwiping) {
        const angle = clamp(
          (dx / Math.max(this.swipeTarget.width, 160)) * Math.PI,
          -Math.PI,
          Math.PI
        );
        if (this.swipeTarget.kind === "card") {
          this.cardDragAngle = angle;
        } else if (this.swipeTarget.actor) {
          this.swipeTarget.actor.dragAngle = angle;
        }
      }
      return;
    }

    // Hover affordance on frames (desktop mouse/pen)
    if (event.pointerType !== "touch") {
      const hit = this.hitTest(event.clientX, event.clientY);
      for (const actor of this.frames) {
        actor.isHovered = hit?.actor === actor && hit.kind === "frame";
      }
      document.body.style.cursor = hit ? "pointer" : "";
    }
  };

  private handlePointerDown = (event: PointerEvent): void => {
    // Let native links/buttons in the DOM handle their own clicks (e.g. contact links on flipped card)
    const targetEl = event.target as HTMLElement | null;
    if (targetEl?.closest("a, button")) {
      this.interruptIntro();
      this.pointerDownTarget = null;
      return;
    }

    this.interruptIntro();
    const hit = this.hitTest(event.clientX, event.clientY);
    this.pointerDownTarget = hit;
    this.pointerDownPos = { x: event.clientX, y: event.clientY, time: performance.now() };
    this.isSwiping = false;

    if (hit && event.pointerType === "touch") {
      if (hit.kind === "card") {
        this.swipeTarget = { kind: "card", width: this.cardBuiltW || 240 };
      } else if (hit.kind === "frame" && hit.actor) {
        this.swipeTarget = { kind: "frame", actor: hit.actor, width: hit.actor.builtW || 320 };
      }
    } else {
      this.swipeTarget = null;
    }
  };

  private handlePointerUp = (event: PointerEvent): void => {
    const dx = event.clientX - this.pointerDownPos.x;
    const dy = event.clientY - this.pointerDownPos.y;
    const dist = Math.hypot(dx, dy);
    const dtMs = Math.max(1, performance.now() - this.pointerDownPos.time);

    if (this.isSwiping && this.swipeTarget) {
      const velocity = Math.abs(dx) / dtMs;
      const commit =
        Math.abs(dx) > this.swipeTarget.width * 0.45 || (velocity >= 0.45 && Math.abs(dx) >= 30);
      const dir: 1 | -1 = dx >= 0 ? 1 : -1;

      if (this.swipeTarget.kind === "card") {
        this.cardDragAngle = 0;
        if (commit) this.flipCard(dir);
      } else if (this.swipeTarget.actor) {
        this.swipeTarget.actor.dragAngle = 0;
        if (commit) this.flipItem(this.swipeTarget.actor.item.id, dir);
      }
      this.isSwiping = false;
      this.swipeTarget = null;
      this.pointerDownTarget = null;
      return;
    }

    this.swipeTarget = null;
    if (!this.pointerDownTarget || dist > 8) {
      this.pointerDownTarget = null;
      return;
    }

    const hit = this.pointerDownTarget;
    this.pointerDownTarget = null;

    if (hit.kind === "card") {
      this.flipCard(1);
    } else if (hit.kind === "tv-button" && hit.actor) {
      this.toggleFilmPlayback(hit.actor.item.id);
    } else if (hit.kind === "frame" && hit.actor) {
      this.flipItem(hit.actor.item.id, 1);
    }
  };

  private handlePointerCancel = (): void => {
    this.cardDragAngle = 0;
    for (const actor of this.frames) {
      actor.dragAngle = 0;
    }
    this.isSwiping = false;
    this.swipeTarget = null;
    this.pointerDownTarget = null;
  };

  private handleKeyDown = (): void => {
    this.interruptIntro();
  };

  private handleWheel = (): void => {
    this.interruptIntro();
  };

  private handleDeviceOrientation = (event: DeviceOrientationEvent): void => {
    if (event.beta === null || event.gamma === null) return;
    this.hasSensorTilt = true;
    if (this.sensorNeutralBeta === null || this.sensorNeutralGamma === null) {
      this.sensorNeutralBeta = event.beta;
      this.sensorNeutralGamma = event.gamma;
    }
    // Gentle EMA re-centering
    this.sensorNeutralBeta += (event.beta - this.sensorNeutralBeta) * 0.015;
    this.sensorNeutralGamma += (event.gamma - this.sensorNeutralGamma) * 0.015;

    const dBeta = clamp(event.beta - this.sensorNeutralBeta, -25, 25);
    const dGamma = clamp(event.gamma - this.sensorNeutralGamma, -25, 25);
    const maxTilt = (10 * Math.PI) / 180;
    this.targetTiltX = (dBeta / 25) * maxTilt;
    this.targetTiltY = (dGamma / 25) * maxTilt;
  };

  private handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.options.onContextLost?.();
  };

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);

    document.body.style.cursor = "";
    this.themeMedia.removeEventListener("change", this.handleThemeChange);
    this.themeObserver.disconnect();
    window.removeEventListener("scroll", this.handleScroll);
    window.removeEventListener("resize", this.handleResize);
    window.removeEventListener("pointermove", this.handlePointerMove);
    window.removeEventListener("pointerdown", this.handlePointerDown);
    window.removeEventListener("pointerup", this.handlePointerUp);
    window.removeEventListener("pointercancel", this.handlePointerCancel);
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("wheel", this.handleWheel);
    window.removeEventListener("deviceorientation", this.handleDeviceOrientation);
    this.options.canvas.removeEventListener("webglcontextlost", this.handleContextLost);

    this.clearGroup(this.cardContentGroup);
    for (const actor of this.frames) {
      actor.videoEl?.pause();
      if (actor.videoEl) {
        actor.videoEl.removeAttribute("src");
        actor.videoEl.load();
      }
      actor.videoTex?.dispose();
      actor.posterTex?.dispose();
      actor.woodBackTex?.dispose();
      actor.tvPanelTex?.dispose();
      actor.tvHousingTex?.dispose();
      actor.frontMediaMat.dispose();
      actor.shadowMat.dispose();
      this.clearGroup(actor.contentGroup);
    }

    this.cardFrontMat.dispose();
    this.cardBackTex.dispose();
    this.cardSheenMat.dispose();
    this.cardShadowMat.dispose();
    this.hangerTopTex.dispose();
    this.wallLightTex.dispose();
    this.wallDarkTex.dispose();
    this.wallMat.dispose();
    this.unitPlane.dispose();
    this.renderer.dispose();
  }
}
