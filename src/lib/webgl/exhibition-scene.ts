import * as THREE from "three";
import { cardIntroState, onCardIntroUpdate } from "$lib/card-intro";
import { easeInCubic, easeInOutSine } from "$lib/scroll-throw";
import { onTiltChange, tiltState } from "$lib/tilt.svelte";
import type {
  CardRegistration,
  ExhibitionContext,
  FrameRegistration
} from "./exhibition-context.svelte";
import { createBevelSparkleMaterial, createWallMaterial } from "./shaders";
import {
  createSoftShadowTexture,
  renderCardBackTexture,
  renderTvBackTexture,
  renderWoodBackTexture
} from "./textures";

const FOV = 40;
const FLIP_TAU = 0.14;
const DRAG_TAU = 0.03;
const TILT_TAU = 0.11;
const HOVER_TAU = 0.12;
const ANGLE_EPS = 0.0008;

interface CachedRect {
  docLeft: number;
  docTop: number;
  width: number;
  height: number;
  borderW: number;
  mediaOffsetX: number;
  mediaOffsetY: number;
  mediaW: number;
  mediaH: number;
}

interface CardVisual {
  group: THREE.Group;
  body: THREE.Mesh;
  sparkle: THREE.Mesh;
  sparkleMat: THREE.ShaderMaterial;
  shadow: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
  frontMat: THREE.MeshStandardMaterial;
  backMat: THREE.MeshStandardMaterial;
  sideMat: THREE.MeshStandardMaterial;
  frontTex: THREE.Texture | null;
  frontSrc: string;
  backTex: THREE.CanvasTexture | null;
  backDirty: boolean;
  currentAngle: number;
  currentTiltX: number;
  currentTiltY: number;
  rect: CachedRect;
}

interface FrameVisual {
  id: string;
  reg: FrameRegistration;
  group: THREE.Group;
  body: THREE.Mesh;
  matPlane: THREE.Mesh | null;
  matBevel: THREE.Mesh | null;
  mediaPlane: THREE.Mesh;
  sparkle: THREE.Mesh;
  sparkleMat: THREE.ShaderMaterial;
  shadow: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
  mouldingMat: THREE.MeshStandardMaterial;
  backMat: THREE.MeshStandardMaterial;
  mediaMat: THREE.MeshBasicMaterial;
  mediaTex: THREE.Texture | null;
  posterTex: THREE.Texture | null;
  videoTex: THREE.VideoTexture | null;
  mediaSrc: string;
  backTex: THREE.CanvasTexture | null;
  backDirty: boolean;
  mediaDirty: boolean;
  currentAngle: number;
  currentHover: number;
  currentTiltX: number;
  currentTiltY: number;
  rect: CachedRect;
}

function isDarkTheme(): boolean {
  const forced = document.documentElement.getAttribute("data-theme");
  if (forced === "dark") return true;
  if (forced === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function measureCardStage(stageEl: HTMLElement): CachedRect {
  const sr = stageEl.getBoundingClientRect();
  const scrollX = window.scrollX;
  const scrollY = window.scrollY;
  // Use unscaled layout dimensions so `.card-throw` CSS `scale` during scroll never shrinks the
  // cached card size or triggers a mismatched back-texture resize.
  const width = Math.max(1, stageEl.offsetWidth || sr.width);
  const height = Math.max(1, stageEl.offsetHeight || sr.height);
  const centerX = sr.left + sr.width / 2;
  const centerY = sr.top + sr.height / 2;
  const borderW = Math.min(9, Math.max(4, width * 0.016));

  return {
    docLeft: centerX - width / 2 + scrollX,
    docTop: centerY - height / 2 + scrollY,
    width,
    height,
    borderW,
    mediaOffsetX: 0,
    mediaOffsetY: 0,
    mediaW: width - borderW * 2,
    mediaH: height - borderW * 2
  };
}

function measureStage(stageEl: HTMLElement, mediaEl: HTMLElement | null): CachedRect {
  const sr = stageEl.getBoundingClientRect();
  const scrollX = window.scrollX;
  const scrollY = window.scrollY;
  const width = Math.max(1, sr.width);
  const height = Math.max(1, sr.height);
  const borderW = Math.min(9, Math.max(4, width * 0.016));

  let mediaW = width - borderW * 2;
  let mediaH = height - borderW * 2;
  let mediaOffsetX = 0;
  let mediaOffsetY = 0;

  if (mediaEl) {
    const mr = mediaEl.getBoundingClientRect();
    if (mr.width > 1 && mr.height > 1) {
      mediaW = mr.width;
      mediaH = mr.height;
      mediaOffsetX = mr.left + mr.width / 2 - (sr.left + sr.width / 2);
      mediaOffsetY = sr.top + sr.height / 2 - (mr.top + mr.height / 2);
    }
  }

  return {
    docLeft: sr.left + scrollX,
    docTop: sr.top + scrollY,
    width,
    height,
    borderW,
    mediaOffsetX,
    mediaOffsetY,
    mediaW,
    mediaH
  };
}

export interface ExhibitionController {
  dispose: () => void;
}

/**
 * Mounts the single DOM-synced Three.js WebGL exhibition scene onto `canvas`.
 * Returns `null` if WebGL cannot be initialized.
 */
export function mountExhibitionScene(
  canvas: HTMLCanvasElement,
  ctx: ExhibitionContext
): ExhibitionController | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance"
    });
  } catch {
    return null;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  let vw = window.innerWidth || 1280;
  let vh = window.innerHeight || 800;
  let baseCameraZ = vh / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));

  const camera = new THREE.PerspectiveCamera(FOV, vw / vh, 10, 12000);
  camera.position.set(0, 0, baseCameraZ);

  renderer.setSize(vw, vh, false);

  let dark = isDarkTheme();

  // Shared directional gallery light + bright neutral museum fill (keeps mats crisp white)
  const dirLight = new THREE.DirectionalLight(0xfffaf0, dark ? 0.95 : 0.9);
  dirLight.position.set(-220, 560, 920);
  scene.add(dirLight);

  const hemiLight = new THREE.HemisphereLight(
    dark ? 0xf2eee6 : 0xffffff,
    dark ? 0x45423c : 0xf0ede6,
    dark ? 1.45 : 2.15
  );
  scene.add(hemiLight);

  // Full-viewport procedural gallery wall plane (behind all frames)
  const wallGeo = new THREE.PlaneGeometry(2, 2);
  const wallMat = createWallMaterial(dark);
  wallMat.uniforms.uResolution.value.set(vw, vh);
  const wallMesh = new THREE.Mesh(wallGeo, wallMat);
  wallMesh.frustumCulled = false;
  wallMesh.renderOrder = -100;
  scene.add(wallMesh);

  // Shared low-poly shadow texture & unit geometries
  const shadowTex = createSoftShadowTexture();
  const unitPlane = new THREE.PlaneGeometry(1, 1);
  const unitBox = new THREE.BoxGeometry(1, 1, 1);

  let cardVisual: CardVisual | null = null;
  const frameVisuals = new Map<string, FrameVisual>();

  let rafId = 0;
  let lastTime = 0;
  let needsRender = true;
  let disposed = false;
  let contextLost = false;
  let layoutDirty = true;

  function applyThemeColors() {
    dark = isDarkTheme();
    wallMat.uniforms.uDark.value = dark ? 1.0 : 0.0;
    dirLight.intensity = dark ? 0.95 : 0.9;
    hemiLight.color.setHex(dark ? 0xf2eee6 : 0xffffff);
    hemiLight.groundColor.setHex(dark ? 0x45423c : 0xf0ede6);
    hemiLight.intensity = dark ? 1.45 : 2.15;

    if (cardVisual) {
      cardVisual.sideMat.color.setHex(dark ? 0xcec6b6 : 0xe2dacb);
      cardVisual.shadowMat.opacity = dark ? 0.45 : 0.24;
      cardVisual.sparkleMat.uniforms.uDark.value = dark ? 1.0 : 0.0;
      cardVisual.backDirty = true;
    }

    for (const fv of frameVisuals.values()) {
      fv.mouldingMat.color.setHex(
        fv.reg.back === "television" ? 0x1e1d1b : dark ? 0x3d3a35 : 0x24221f
      );
      fv.shadowMat.opacity = dark ? 0.58 : 0.28;
      fv.sparkleMat.uniforms.uDark.value = dark ? 1.0 : 0.0;
      if (fv.reg.back === "wood") fv.backDirty = true;
    }

    scheduleRender();
  }

  function buildCardVisual(reg: CardRegistration): CardVisual {
    const group = new THREE.Group();
    const frontMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.02
    });
    const backMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.0
    });
    const sideMat = new THREE.MeshStandardMaterial({
      color: dark ? 0xcec6b6 : 0xe2dacb,
      roughness: 0.85,
      metalness: 0.0
    });

    const body = new THREE.Mesh(unitBox, [sideMat, sideMat, sideMat, sideMat, frontMat, backMat]);
    group.add(body);

    const sparkleMat = createBevelSparkleMaterial();
    sparkleMat.uniforms.uDark.value = dark ? 1.0 : 0.0;
    sparkleMat.uniforms.uBorderFrac.value.set(0.018, 0.012);
    const sparkle = new THREE.Mesh(unitPlane, sparkleMat);
    sparkle.position.z = 0.52;
    group.add(sparkle);

    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: dark ? 0.45 : 0.24,
      depthWrite: false
    });
    const shadow = new THREE.Mesh(unitPlane, shadowMat);
    shadow.renderOrder = -5;
    scene.add(shadow);
    scene.add(group);

    return {
      group,
      body,
      sparkle,
      sparkleMat,
      shadow,
      shadowMat,
      frontMat,
      backMat,
      sideMat,
      frontTex: null,
      frontSrc: "",
      backTex: null,
      backDirty: true,
      currentAngle: reg.getTurns() * Math.PI,
      currentTiltX: 0,
      currentTiltY: 0,
      rect: measureCardStage(reg.stageEl)
    };
  }

  function disposeCardVisual(cv: CardVisual) {
    scene.remove(cv.group);
    scene.remove(cv.shadow);
    cv.frontTex?.dispose();
    cv.backTex?.dispose();
    cv.frontMat.dispose();
    cv.backMat.dispose();
    cv.sideMat.dispose();
    cv.sparkleMat.dispose();
    cv.shadowMat.dispose();
  }

  function buildFrameVisual(reg: FrameRegistration): FrameVisual {
    const group = new THREE.Group();
    const isTv = reg.back === "television";

    const mouldingMat = new THREE.MeshStandardMaterial({
      color: isTv ? 0x1e1d1b : dark ? 0x3d3a35 : 0x24221f,
      roughness: isTv ? 0.58 : 0.64,
      metalness: isTv ? 0.08 : 0.05
    });
    const backMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: isTv ? 0.68 : 0.88,
      metalness: 0.02
    });

    const body = new THREE.Mesh(unitBox, [
      mouldingMat,
      mouldingMat,
      mouldingMat,
      mouldingMat,
      mouldingMat,
      backMat
    ]);
    group.add(body);

    let matPlane: THREE.Mesh | null = null;
    let matBevel: THREE.Mesh | null = null;
    if (!isTv) {
      const matMaterial = new THREE.MeshStandardMaterial({
        color: 0xfbfaf6,
        roughness: 0.94,
        metalness: 0.0
      });
      matPlane = new THREE.Mesh(unitPlane, matMaterial);
      group.add(matPlane);

      const bevelMaterial = new THREE.MeshStandardMaterial({
        color: 0xe4dfd4,
        roughness: 0.92,
        metalness: 0.0
      });
      matBevel = new THREE.Mesh(unitPlane, bevelMaterial);
      group.add(matBevel);
    }

    const mediaMat = new THREE.MeshBasicMaterial({
      color: isTv ? 0x141413 : 0xf2f0ea
    });
    const mediaPlane = new THREE.Mesh(unitPlane, mediaMat);
    group.add(mediaPlane);

    const sparkleMat = createBevelSparkleMaterial();
    sparkleMat.uniforms.uDark.value = dark ? 1.0 : 0.0;
    const sparkle = new THREE.Mesh(unitPlane, sparkleMat);
    group.add(sparkle);

    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: dark ? 0.58 : 0.28,
      depthWrite: false
    });
    const shadow = new THREE.Mesh(unitPlane, shadowMat);
    shadow.renderOrder = -10;
    scene.add(shadow);
    scene.add(group);

    return {
      id: reg.id,
      reg,
      group,
      body,
      matPlane,
      matBevel,
      mediaPlane,
      sparkle,
      sparkleMat,
      shadow,
      shadowMat,
      mouldingMat,
      backMat,
      mediaMat,
      mediaTex: null,
      posterTex: null,
      videoTex: null,
      mediaSrc: "",
      backTex: null,
      backDirty: true,
      mediaDirty: true,
      currentAngle: reg.getTurns() * Math.PI,
      currentHover: 0,
      currentTiltX: 0,
      currentTiltY: 0,
      rect: measureStage(reg.stageEl, reg.getMediaEl())
    };
  }

  function disposeFrameVisual(fv: FrameVisual) {
    scene.remove(fv.group);
    scene.remove(fv.shadow);
    fv.mediaTex?.dispose();
    fv.posterTex?.dispose();
    fv.videoTex?.dispose();
    fv.backTex?.dispose();
    fv.mouldingMat.dispose();
    fv.backMat.dispose();
    fv.mediaMat.dispose();
    fv.sparkleMat.dispose();
    fv.shadowMat.dispose();
    if (fv.matPlane) (fv.matPlane.material as THREE.Material).dispose();
    if (fv.matBevel) (fv.matBevel.material as THREE.Material).dispose();
  }

  const resizeObserver = new ResizeObserver(() => {
    layoutDirty = true;
    scheduleRender();
  });

  function syncRegistry() {
    // Business card
    if (ctx.card && !cardVisual) {
      cardVisual = buildCardVisual(ctx.card);
      resizeObserver.observe(ctx.card.stageEl);
    } else if (!ctx.card && cardVisual) {
      disposeCardVisual(cardVisual);
      cardVisual = null;
    }

    // Remove unregistered frames
    for (const [id, fv] of frameVisuals.entries()) {
      if (!ctx.frames.has(id)) {
        resizeObserver.unobserve(fv.reg.stageEl);
        disposeFrameVisual(fv);
        frameVisuals.delete(id);
      }
    }

    // Add newly registered frames
    for (const [id, reg] of ctx.frames.entries()) {
      if (!frameVisuals.has(id)) {
        const fv = buildFrameVisual(reg);
        frameVisuals.set(id, fv);
        resizeObserver.observe(reg.stageEl);
      }
    }

    layoutDirty = true;
    scheduleRender();
  }

  function refreshLayoutMeasurements() {
    layoutDirty = false;
    if (ctx.card && cardVisual) {
      const next = measureCardStage(ctx.card.stageEl);
      if (
        Math.abs(next.width - cardVisual.rect.width) > 1 ||
        Math.abs(next.height - cardVisual.rect.height) > 1
      ) {
        cardVisual.backDirty = true;
      }
      cardVisual.rect = next;
    }

    for (const fv of frameVisuals.values()) {
      const next = measureStage(fv.reg.stageEl, fv.reg.getMediaEl());
      if (Math.abs(next.width - fv.rect.width) > 1 || Math.abs(next.height - fv.rect.height) > 1) {
        fv.backDirty = true;
      }
      fv.rect = next;
    }
  }

  /**
   * Loads a responsive image URL into a clean `HTMLImageElement` (without mismatched HTML
   * `width`/`height` attributes from `<enhanced:img>`, which can cause WebGL2 `texStorage2D`
   * size mismatches) and returns a crisp `THREE.Texture`.
   */
  function loadCleanImageTexture(src: string, onLoaded: (tex: THREE.Texture) => void) {
    const cleanImg = new Image();
    cleanImg.decoding = "async";
    cleanImg.onload = () => {
      if (disposed) return;
      const tex = new THREE.Texture(cleanImg);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      onLoaded(tex);
      scheduleRender();
    };
    cleanImg.src = src;
  }

  function syncCardTextures(cv: CardVisual, reg: CardRegistration) {
    const img = reg.getImgEl();
    if (img) {
      const src = img.currentSrc || img.src;
      if (src && cv.frontSrc !== src) {
        cv.frontSrc = src;
        loadCleanImageTexture(src, (tex) => {
          if (cv.frontSrc !== src) {
            tex.dispose();
            return;
          }
          cv.frontTex?.dispose();
          cv.frontTex = tex;
          cv.frontMat.map = tex;
          cv.frontMat.needsUpdate = true;
        });
      }
    }

    if (cv.backDirty) {
      cv.backDirty = false;
      cv.backTex = renderCardBackTexture(reg.backEl, dark, dpr, cv.backTex ?? undefined);
      cv.backMat.map = cv.backTex;
      cv.backMat.needsUpdate = true;
    }
  }

  function syncFrameTextures(fv: FrameVisual) {
    const mediaEl = fv.reg.getMediaEl();

    if (mediaEl instanceof HTMLImageElement) {
      const src = mediaEl.currentSrc || mediaEl.src;
      if (src && (fv.mediaSrc !== src || fv.mediaDirty)) {
        fv.mediaDirty = false;
        fv.mediaSrc = src;
        loadCleanImageTexture(src, (tex) => {
          if (fv.mediaSrc !== src) {
            tex.dispose();
            return;
          }
          fv.mediaTex?.dispose();
          fv.mediaTex = tex;
          fv.mediaMat.map = tex;
          fv.mediaMat.color.setHex(0xffffff);
          fv.mediaMat.needsUpdate = true;
        });
      }
    } else if (mediaEl instanceof HTMLVideoElement) {
      // Load poster fallback once so paused videos with preload="metadata" look crisp
      const posterUrl = fv.reg.getPosterUrl?.();
      if (posterUrl && !fv.posterTex && !fv.videoTex) {
        loadCleanImageTexture(posterUrl, (tex) => {
          fv.posterTex?.dispose();
          fv.posterTex = tex;
          if (!fv.videoTex) {
            fv.mediaMat.map = tex;
            fv.mediaMat.color.setHex(0xffffff);
            fv.mediaMat.needsUpdate = true;
          }
        });
      }

      // Bind VideoTexture as soon as video has decoded frame data
      if (mediaEl.readyState >= 2) {
        if (!fv.videoTex) {
          const vtex = new THREE.VideoTexture(mediaEl);
          vtex.colorSpace = THREE.SRGBColorSpace;
          vtex.minFilter = THREE.LinearFilter;
          vtex.magFilter = THREE.LinearFilter;
          vtex.generateMipmaps = false;
          fv.videoTex = vtex;
          fv.mediaMat.map = vtex;
          fv.mediaMat.color.setHex(0xffffff);
          fv.mediaMat.needsUpdate = true;
        }
        fv.mediaDirty = false;
      }
    }

    if (fv.backDirty) {
      fv.backDirty = false;
      const { width, height } = fv.rect;
      if (fv.reg.back === "television") {
        fv.backTex = renderTvBackTexture(
          width,
          height,
          fv.reg.label,
          fv.reg.isVideoPaused?.() ?? true,
          dpr,
          fv.backTex ?? undefined,
          {
            stageEl: fv.reg.stageEl,
            buttonEl: fv.reg.getBackButtonEl?.() ?? null,
            hovered: fv.reg.isBackButtonHovered?.() ?? false,
            pressed: fv.reg.isBackButtonPressed?.() ?? false
          }
        );
      } else {
        fv.backTex = renderWoodBackTexture(
          width,
          height,
          fv.reg.label,
          fv.reg.seed,
          dark,
          dpr,
          fv.backTex ?? undefined
        );
      }
      fv.backMat.map = fv.backTex;
      fv.backMat.needsUpdate = true;
    }
  }

  function updateFrameGeometry(fv: FrameVisual) {
    const { width, height, borderW, mediaW, mediaH, mediaOffsetX, mediaOffsetY } = fv.rect;
    const depth = Math.min(16, Math.max(6, width * 0.03));

    fv.body.scale.set(width, height, depth);

    const frontZ = depth / 2;
    if (fv.matPlane && fv.matBevel) {
      const innerW = Math.max(1, width - borderW * 2);
      const innerH = Math.max(1, height - borderW * 2);
      fv.matPlane.scale.set(innerW, innerH, 1);
      fv.matPlane.position.set(0, 0, frontZ + 0.15);

      fv.matBevel.scale.set(mediaW + 2, mediaH + 2, 1);
      fv.matBevel.position.set(mediaOffsetX, mediaOffsetY, frontZ + 0.25);
    }

    fv.mediaPlane.scale.set(mediaW, mediaH, 1);
    fv.mediaPlane.position.set(mediaOffsetX, mediaOffsetY, frontZ + 0.4);

    fv.sparkle.scale.set(width, height, 1);
    fv.sparkle.position.set(0, 0, frontZ + 0.6);
    fv.sparkleMat.uniforms.uBorderFrac.value.set(borderW / width, borderW / height);
  }

  function renderFrame(now: number) {
    rafId = 0;
    if (disposed || contextLost || document.hidden) return;

    const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 1 / 60;
    lastTime = now;

    if (layoutDirty) {
      refreshLayoutMeasurements();
    }

    const scrollY = window.scrollY;
    const scrollX = window.scrollX;
    const progress = ctx.scrollProgress;

    // Unified camera approach: smoothly steps toward the gallery wall over the first screen
    const approachEased = easeInOutSine(progress);
    const camZoomFactor = 1.28 - 0.28 * approachEased;
    camera.position.z = baseCameraZ * camZoomFactor;

    // Update wall grain shader so wall zooms with camera and scrolls with page
    wallMat.uniforms.uScrollY.value = scrollY;
    wallMat.uniforms.uWallZoom.value = 1 / camZoomFactor;

    let keepRunning = false;

    // --- Update Business Card ---
    if (ctx.card && cardVisual) {
      const cv = cardVisual;
      const reg = ctx.card;
      syncCardTextures(cv, reg);

      const { width, height } = cv.rect;
      const depth = Math.min(4, Math.max(2, width * 0.01));

      cv.body.scale.set(width, height, depth);
      cv.sparkle.scale.set(width, height, 1);
      cv.sparkle.position.z = depth / 2 + 0.35;

      // Target flip angle (accumulating turns + swipe drag + intro peek)
      const targetAngle = THREE.MathUtils.degToRad(
        reg.getTurns() * 180 + reg.getDragAngle() + cardIntroState.peekDeg
      );
      const tau = reg.isDragging() ? DRAG_TAU : FLIP_TAU;
      const kFlip = 1 - Math.exp(-dt / tau);
      cv.currentAngle += (targetAngle - cv.currentAngle) * kFlip;
      if (Math.abs(targetAngle - cv.currentAngle) > ANGLE_EPS) {
        keepRunning = true;
      } else {
        cv.currentAngle = targetAngle;
      }

      // Unified tilt (orientation, viewport pointer, or touch on card)
      let targetTx = tiltState.x;
      let targetTy = tiltState.y;
      if (tiltState.touchNode === reg.stageEl) {
        targetTx = tiltState.touchX;
        targetTy = tiltState.touchY;
      }
      const kTilt = 1 - Math.exp(-dt / TILT_TAU);
      cv.currentTiltX += (targetTx - cv.currentTiltX) * kTilt;
      cv.currentTiltY += (targetTy - cv.currentTiltY) * kTilt;
      if (
        Math.abs(targetTx - cv.currentTiltX) > ANGLE_EPS ||
        Math.abs(targetTy - cv.currentTiltY) > ANGLE_EPS
      ) {
        keepRunning = true;
      }

      // Hero scroll throw + intro drop
      const throwT = easeInCubic(progress / 0.85);
      const recedeT = easeInOutSine(progress / 0.85);
      const throwY = (vh * 0.5 + height) * throwT;
      const introY = (vh + height) * cardIntroState.dropProgress;
      const rollRad = THREE.MathUtils.degToRad(-(7 * throwT) + cardIntroState.rollDeg);

      // Card sits at distance `baseCameraZ` from camera at rest (exact 1:1 DOM size),
      // then recedes toward the wall as it's thrown up
      const cardRestZ = baseCameraZ * 0.28;
      const cardZ = cardRestZ - recedeT * (baseCameraZ * 0.72);
      const cardScale = 1 - 0.15 * recedeT;

      // Center of the sticky hero view
      const baseWorldX = cv.rect.docLeft + width / 2 - vw / 2;
      const baseWorldY = 0;

      cv.group.position.set(baseWorldX, baseWorldY + throwY + introY, cardZ);
      cv.group.scale.setScalar(cardScale);
      cv.group.rotation.order = "YXZ";
      cv.group.rotation.x = THREE.MathUtils.degToRad(-cv.currentTiltY * 10);
      cv.group.rotation.y = cv.currentAngle + THREE.MathUtils.degToRad(cv.currentTiltX * 10);
      cv.group.rotation.z = rollRad;

      cv.sparkleMat.uniforms.uTilt.value.set(cv.currentTiltX, cv.currentTiltY);
      cv.sparkleMat.uniforms.uHover.value = tiltState.pointerActive ? 0.5 : 0.25;

      // Card shadow: placed strictly behind the tilted/turning card's deepest Z corner and
      // perspective-compensated so it never clips through the card or shifts in apparent size
      const facing = Math.max(0.08, Math.abs(Math.cos(cv.currentAngle)));
      const cardBackZ =
        (width / 2) * Math.abs(Math.sin(cv.group.rotation.y)) +
        (height / 2) * Math.abs(Math.sin(cv.group.rotation.x)) +
        depth / 2 +
        8;
      const cardShadowZ = cardZ - Math.max(16, cardBackZ * cardScale);
      const cardCamDist = Math.max(1, camera.position.z - cardZ);
      const cardPersp = (camera.position.z - cardShadowZ) / cardCamDist;
      const cardShadowX = baseWorldX - cv.currentTiltX * 12;
      const cardShadowY = baseWorldY + throwY + introY - 22 - cv.currentTiltY * 8;
      cv.shadow.position.set(cardShadowX * cardPersp, cardShadowY * cardPersp, cardShadowZ);
      cv.shadow.scale.set(
        width * 1.24 * facing * cardScale * cardPersp,
        height * 1.18 * cardScale * cardPersp,
        1
      );
      cv.shadowMat.opacity =
        (dark ? 0.45 : 0.24) * cardIntroState.shadowOpacity * (1 - throwT * 0.85);
      cv.group.visible = throwT < 0.99;
      cv.shadow.visible = throwT < 0.99;

      if (cardIntroState.active) keepRunning = true;
    }

    // --- Update Gallery Frames (6 Pictures + 3 Films) ---
    for (const fv of frameVisuals.values()) {
      const { docLeft, docTop, width, height } = fv.rect;
      const screenTop = docTop - scrollY;
      const screenBottom = screenTop + height;
      const visible = screenBottom > -260 && screenTop < vh + 260;

      fv.group.visible = visible;
      fv.shadow.visible = visible;
      if (!visible) continue;

      syncFrameTextures(fv);
      updateFrameGeometry(fv);

      const worldX = docLeft - scrollX + width / 2 - vw / 2;
      const worldY = vh / 2 - (screenTop + height / 2);

      // Flip rotation + hover affordance
      const hovered = fv.reg.isHovered() && !fv.reg.isDragging();
      const targetHover = hovered ? 1 : 0;
      const kHover = 1 - Math.exp(-dt / HOVER_TAU);
      fv.currentHover += (targetHover - fv.currentHover) * kHover;
      if (Math.abs(targetHover - fv.currentHover) > ANGLE_EPS) keepRunning = true;

      const hoverAngleDeg = hovered ? 5.5 : 0;
      const targetAngle = THREE.MathUtils.degToRad(
        fv.reg.getTurns() * 180 + fv.reg.getDragAngle() + hoverAngleDeg
      );
      const tau = fv.reg.isDragging() ? DRAG_TAU : FLIP_TAU;
      const kFlip = 1 - Math.exp(-dt / tau);
      fv.currentAngle += (targetAngle - fv.currentAngle) * kFlip;
      if (Math.abs(targetAngle - fv.currentAngle) > ANGLE_EPS) {
        keepRunning = true;
      } else {
        fv.currentAngle = targetAngle;
      }

      // Unified tactile 3D tilt on every visible frame:
      // 1) Device orientation tilts all visible frames gently in unison
      // 2) Touch drag tilts the touched frame
      // 3) Desktop pointer tilts the hovered/nearby frame subtly toward the cursor
      let targetTx = 0;
      let targetTy = 0;
      if (tiltState.orientationActive) {
        targetTx = tiltState.x * 0.65;
        targetTy = tiltState.y * 0.65;
      } else if (tiltState.touchNode === fv.reg.stageEl) {
        targetTx = tiltState.touchX * 0.9;
        targetTy = tiltState.touchY * 0.9;
      } else if (tiltState.pointerActive) {
        const cx = docLeft - scrollX + width / 2;
        const cy = screenTop + height / 2;
        const dx = (tiltState.pointerX - cx) / Math.max(width * 0.85, 220);
        const dy = (tiltState.pointerY - cy) / Math.max(height * 0.85, 220);
        const dist = Math.hypot(dx, dy);
        const proximity = Math.max(0, 1 - dist * 0.45);
        targetTx = THREE.MathUtils.clamp(dx, -1, 1) * proximity * 0.72;
        targetTy = THREE.MathUtils.clamp(dy, -1, 1) * proximity * 0.72;
      }

      const kTilt = 1 - Math.exp(-dt / TILT_TAU);
      fv.currentTiltX += (targetTx - fv.currentTiltX) * kTilt;
      fv.currentTiltY += (targetTy - fv.currentTiltY) * kTilt;
      if (
        Math.abs(targetTx - fv.currentTiltX) > ANGLE_EPS ||
        Math.abs(targetTy - fv.currentTiltY) > ANGLE_EPS
      ) {
        keepRunning = true;
      }

      // Lift frame off wall while turning so its edges never clip the wall plane
      const lift = Math.abs(Math.sin(fv.currentAngle));
      const liftHeight = Math.min(28, Math.max(10, width * 0.04));
      const frameZ = lift * liftHeight;

      const maxFrameTiltDeg = 4.8;
      fv.group.position.set(worldX, worldY, frameZ);
      fv.group.rotation.order = "YXZ";
      fv.group.rotation.x = THREE.MathUtils.degToRad(-fv.currentTiltY * maxFrameTiltDeg);
      fv.group.rotation.y =
        fv.currentAngle + THREE.MathUtils.degToRad(fv.currentTiltX * maxFrameTiltDeg);

      // Update bevel sparkle uniforms
      fv.sparkleMat.uniforms.uTilt.value.set(fv.currentTiltX, fv.currentTiltY);
      fv.sparkleMat.uniforms.uHover.value = fv.currentHover;

      // Soft cast wall shadow: placed strictly behind the tilted/hovered/turning frame's deepest Z
      // corner and perspective-compensated back to the wall plane so it never slices through the
      // frame or TV mesh
      const facing = Math.max(0.08, Math.abs(Math.cos(fv.currentAngle)));
      const frameDepth = Math.min(16, Math.max(6, width * 0.03));
      const frameBackZ =
        (width / 2) * Math.abs(Math.sin(fv.group.rotation.y)) +
        (height / 2) * Math.abs(Math.sin(fv.group.rotation.x)) +
        frameDepth / 2 +
        8;
      const frameShadowZ = Math.min(-2, frameZ - frameBackZ);
      const framePersp = (camera.position.z - frameShadowZ) / Math.max(1, camera.position.z);
      const frameShadowX = worldX + 8 - fv.currentTiltX * 8;
      const frameShadowY = worldY - 12 - lift * 16 - fv.currentTiltY * 6;
      fv.shadow.position.set(frameShadowX * framePersp, frameShadowY * framePersp, frameShadowZ);
      fv.shadow.scale.set(
        width * (1.22 + lift * 0.08) * facing * framePersp,
        height * (1.22 + lift * 0.05) * framePersp,
        1
      );
      fv.shadowMat.opacity = (dark ? 0.58 : 0.28) * (1 - lift * 0.25);

      // Keep render loop alive while a visible film is actively playing
      const mediaEl = fv.reg.getMediaEl();
      if (
        mediaEl instanceof HTMLVideoElement &&
        !mediaEl.paused &&
        !mediaEl.ended &&
        mediaEl.readyState >= 2
      ) {
        keepRunning = true;
      }
    }

    renderer.render(scene, camera);

    // Activate WebGL presentation on the DOM once the first frame is on screen
    if (!ctx.webglActive) {
      ctx.webglActive = true;
      // Re-measure flat DOM rects (card back links & TV back buttons) once `.webgl-active` applies
      requestAnimationFrame(() => {
        if (disposed) return;
        layoutDirty = true;
        if (cardVisual) cardVisual.backDirty = true;
        for (const fv of frameVisuals.values()) {
          if (fv.reg.back === "television") fv.backDirty = true;
        }
        scheduleRender();
      });
    }

    if (keepRunning || needsRender) {
      needsRender = false;
      rafId = requestAnimationFrame(renderFrame);
    } else {
      lastTime = 0;
    }
  }

  function scheduleRender() {
    if (disposed || contextLost || document.hidden) return;
    needsRender = true;
    if (!rafId) {
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  function onResize() {
    vw = window.innerWidth || 1280;
    vh = window.innerHeight || 800;
    baseCameraZ = vh / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    camera.aspect = vw / vh;
    camera.updateProjectionMatrix();
    renderer.setSize(vw, vh, false);
    wallMat.uniforms.uResolution.value.set(vw, vh);
    layoutDirty = true;
    scheduleRender();
  }

  function onScroll() {
    scheduleRender();
  }

  function onVisibilityChange() {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTime = 0;
    } else {
      scheduleRender();
    }
  }

  function onContextLost(event: Event) {
    event.preventDefault();
    contextLost = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    ctx.webglActive = false;
  }

  function onContextRestored() {
    contextLost = false;
    if (cardVisual) cardVisual.backDirty = true;
    for (const fv of frameVisuals.values()) {
      fv.backDirty = true;
      fv.mediaDirty = true;
    }
    scheduleRender();
  }

  // Observe theme changes (both prefers-color-scheme and data-theme attribute)
  const colorSchemeMq = window.matchMedia("(prefers-color-scheme: dark)");
  colorSchemeMq.addEventListener("change", applyThemeColors);
  const themeObserver = new MutationObserver(applyThemeColors);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"]
  });

  // Wire exhibition context hooks
  ctx._setSceneHooks({
    requestRender: scheduleRender,
    markBackDirty(id) {
      if (id === "card" && cardVisual) {
        cardVisual.backDirty = true;
      } else {
        const fv = frameVisuals.get(id);
        if (fv) fv.backDirty = true;
      }
      scheduleRender();
    },
    markMediaDirty(id) {
      if (id === "card" && cardVisual) {
        cardVisual.frontSrc = "";
      } else {
        const fv = frameVisuals.get(id);
        if (fv) fv.mediaDirty = true;
      }
      scheduleRender();
    },
    onRegistryChange: syncRegistry
  });

  const unsubTilt = onTiltChange(scheduleRender);
  const unsubIntro = onCardIntroUpdate(scheduleRender);

  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVisibilityChange);
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);

  // Re-render card back texture once web fonts finish loading
  document.fonts?.ready.then(() => {
    if (disposed) return;
    if (cardVisual) cardVisual.backDirty = true;
    for (const fv of frameVisuals.values()) fv.backDirty = true;
    scheduleRender();
  });

  // Initial sync & first frame
  syncRegistry();
  scheduleRender();

  return {
    dispose() {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      ctx._setSceneHooks(null);
      ctx.webglActive = false;
      unsubTilt();
      unsubIntro();
      resizeObserver.disconnect();
      themeObserver.disconnect();
      colorSchemeMq.removeEventListener("change", applyThemeColors);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);

      if (cardVisual) {
        disposeCardVisual(cardVisual);
        cardVisual = null;
      }
      for (const fv of frameVisuals.values()) {
        disposeFrameVisual(fv);
      }
      frameVisuals.clear();

      wallGeo.dispose();
      wallMat.dispose();
      shadowTex.dispose();
      unitPlane.dispose();
      unitBox.dispose();
      renderer.dispose();
    }
  };
}
