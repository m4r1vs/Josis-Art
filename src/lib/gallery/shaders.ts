import * as THREE from "three";

/**
 * Full-viewport painted drywall shader matching `+layout.svelte` & `+page.svelte`:
 * - Exact Museum Alabaster (#faf9f6) / Archival Charcoal (#111110) base color
 * - Real 420px wall-light.webp (multiply @ 0.06) / wall-dark.webp (screen @ 0.06) tile
 * - Scrolls 1:1 with document scrollY and zooms smoothly (1/1.4 -> 1) about the hero
 *   painting's center during the hero scroll throw (0 -> 100svh)
 * - Viewport-fixed radial vignette (ellipse at 50% 18%)
 */
export function createWallMaterial(
  wallLightTex: THREE.Texture,
  wallDarkTex: THREE.Texture
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uWallLightTex: { value: wallLightTex },
      uWallDarkTex: { value: wallDarkTex },
      uIsDark: { value: 0.0 },
      uResolution: { value: new THREE.Vector2(1280, 800) },
      uScrollY: { value: 0.0 },
      uZoom: { value: 1.0 },
      uZoomOriginY: { value: 1200.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.9999, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uWallLightTex;
      uniform sampler2D uWallDarkTex;
      uniform float uIsDark;
      uniform vec2 uResolution;
      uniform float uScrollY;
      uniform float uZoom;
      uniform float uZoomOriginY;
      varying vec2 vUv;

      void main() {
        // CSS viewport pixel coordinates (origin top-left)
        vec2 cssPx = vec2(vUv.x * uResolution.x, (1.0 - vUv.y) * uResolution.y);
        // Document-space position relative to horizontal center
        vec2 pagePos = vec2(cssPx.x - uResolution.x * 0.5, cssPx.y + uScrollY);

        // Apply hero approach zoom around (0, uZoomOriginY)
        vec2 origin = vec2(0.0, uZoomOriginY);
        vec2 wallPos = origin + (pagePos - origin) / max(uZoom, 0.01);

        // 420px seamless drywall tile
        vec2 tileUv = vec2(wallPos.x / 420.0, -wallPos.y / 420.0);

        // Exact CSS base colors in sRGB
        vec3 bgLight = vec3(250.0 / 255.0, 249.0 / 255.0, 246.0 / 255.0); // #faf9f6
        vec3 bgDark = vec3(17.0 / 255.0, 17.0 / 255.0, 16.0 / 255.0);    // #111110
        vec3 baseColor = mix(bgLight, bgDark, uIsDark);

        // Viewport-fixed radial vignette: ellipse at 50% 18%
        vec2 vigDelta = vec2(
          (vUv.x - 0.5) / 0.5,
          ((1.0 - vUv.y) - 0.18) / 0.82
        );
        float vigDist = clamp(length(vigDelta), 0.0, 1.0);

        vec4 vigLight = mix(
          vec4(1.0, 1.0, 1.0, 0.35),
          vec4(216.0 / 255.0, 211.0 / 255.0, 198.0 / 255.0, 0.22),
          vigDist
        );
        vec4 vigDark = mix(
          vec4(1.0, 250.0 / 255.0, 240.0 / 255.0, 0.03),
          vec4(0.0, 0.0, 0.0, 0.35),
          vigDist
        );
        vec4 vig = mix(vigLight, vigDark, uIsDark);
        vec3 withVig = mix(baseColor, vig.rgb, vig.a);

        // Drywall grain blend: multiply @ 0.06 in light, screen @ 0.06 in dark
        vec3 grainLight = texture2D(uWallLightTex, tileUv).rgb;
        vec3 grainDark = texture2D(uWallDarkTex, tileUv).rgb;

        vec3 blendedLight = mix(withVig, withVig * grainLight, 0.06);
        vec3 blendedDark = mix(withVig, 1.0 - (1.0 - withVig) * (1.0 - grainDark), 0.06);
        vec3 finalColor = mix(blendedLight, blendedDark, uIsDark);

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `
  });
}

/**
 * Soft two-layer elliptical radial-gradient shadow matching `.card-shadow` and `.turn-shadow`.
 */
export function createSoftShadowMaterial(
  color: THREE.Color,
  opacity: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uColor: { value: color.clone() },
      uOpacity: { value: opacity }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        // Rounded-rectangle distance for realistic frame/card cast shadow
        vec2 boxHalf = vec2(0.72, 0.72);
        vec2 q = abs(p) - boxHalf;
        float boxDist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);

        float core = 1.0 - smoothstep(-0.08, 0.28, boxDist);
        float halo = 1.0 - smoothstep(-0.18, 0.34, boxDist);
        float alpha = clamp(core * 0.72 + halo * 0.28, 0.0, 1.0) * uOpacity;

        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });
}

/**
 * Subtle drifting radial paper sheen for the business card's paper back (matching `.face.back::after`).
 */
export function createPaperSheenMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uOffset: { value: new THREE.Vector2(0, 0) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec2 uOffset;
      varying vec2 vUv;

      void main() {
        vec2 center = vec2(0.5, 0.5) + uOffset;
        float d = length(vUv - center);
        float glow = (1.0 - smoothstep(0.0, 0.55, d)) * 0.20;
        gl_FragColor = vec4(1.0, 1.0, 1.0, glow);
      }
    `
  });
}
