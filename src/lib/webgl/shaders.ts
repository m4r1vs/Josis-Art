import * as THREE from "three";

/**
 * Gallery wall ShaderMaterial:
 * - Light ("Museum Alabaster") and dark ("Archival Charcoal") palettes matching +layout.svelte
 * - Subtle warm overhead exhibition spotlight glow (matching the approved white-cube design)
 * - Fine painted-drywall orange-peel grain that scrolls with the page and scales with camera approach
 * - Gentle outer vignette
 */
export function createWallMaterial(dark: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uResolution: { value: new THREE.Vector2(1280, 800) },
      uScrollY: { value: 0 },
      uWallZoom: { value: 1 },
      uDark: { value: dark ? 1.0 : 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.9999, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform vec2 uResolution;
      uniform float uScrollY;
      uniform float uWallZoom;
      uniform float uDark;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      void main() {
        // Base alabaster (light) vs archival charcoal (dark)
        vec3 bgLight = vec3(0.968, 0.964, 0.945); // #f7f6f1 Museum Alabaster
        vec3 bgDark  = vec3(0.067, 0.067, 0.063); // #111110 Archival Charcoal
        vec3 baseColor = mix(bgLight, bgDark, uDark);

        // Overhead gallery spotlight glow (centered near top)
        vec2 spotPos = vec2((vUv.x - 0.5) * 1.35, (1.0 - vUv.y - 0.06) * 2.1);
        float spotDist = length(spotPos);
        float spot = exp(-spotDist * spotDist * 1.9);
        vec3 spotLightColor = vec3(1.0, 0.992, 0.962);
        vec3 spotDarkColor  = vec3(0.16, 0.155, 0.145);
        baseColor = mix(baseColor, mix(spotLightColor, spotDarkColor, uDark), spot * mix(0.55, 0.35, uDark));

        // Subtle outer vignette
        vec2 vigPos = (vUv - vec2(0.5, 0.62)) * vec2(1.15, 1.15);
        float vig = smoothstep(0.35, 1.25, length(vigPos));
        vec3 vigLight = vec3(0.875, 0.858, 0.818);
        vec3 vigDark  = vec3(0.02, 0.02, 0.018);
        baseColor = mix(baseColor, mix(vigLight, vigDark, uDark), vig * mix(0.24, 0.42, uDark));

        // Fine painted-drywall orange-peel relief in page coordinates so frames stay nailed to wall
        vec2 centeredPx = (vUv - 0.5) * uResolution / max(uWallZoom, 0.5);
        vec2 wallCoord = vec2(centeredPx.x, -centeredPx.y + uScrollY) * 0.28;
        float n1 = valueNoise(wallCoord);
        float n2 = valueNoise(wallCoord * 2.3 + 17.3);
        float relief = (n1 * 0.6 + n2 * 0.4) - 0.5;
        float nShift = valueNoise(wallCoord + vec2(-0.45, -0.45));
        float bump = (n1 - nShift);

        float grainDelta = (relief * 0.007 + bump * 0.01) * mix(1.0, 0.65, uDark);
        baseColor += vec3(grainDelta);

        gl_FragColor = vec4(baseColor, 1.0);
      }
    `
  });
}

/**
 * Understated interactive bevel sparkle & warm sheen shader for frame mouldings.
 * Renders only on the narrow bevel perimeter (transparent inside the mat/artwork opening).
 * Reacts subtly to frame tilt, hover/turn angle, and the shared overhead gallery light.
 */
export function createBevelSparkleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTilt: { value: new THREE.Vector2(0, 0) },
      uHover: { value: 0 },
      uBorderFrac: { value: new THREE.Vector2(0.025, 0.02) },
      uDark: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform vec2 uTilt;
      uniform float uHover;
      uniform vec2 uBorderFrac;
      uniform float uDark;

      void main() {
        // Mask strictly to the frame moulding border
        float edgeX = min(vUv.x, 1.0 - vUv.x);
        float edgeY = min(vUv.y, 1.0 - vUv.y);
        float onBorderX = 1.0 - smoothstep(uBorderFrac.x * 0.85, uBorderFrac.x * 1.15, edgeX);
        float onBorderY = 1.0 - smoothstep(uBorderFrac.y * 0.85, uBorderFrac.y * 1.15, edgeY);
        float borderMask = max(onBorderX, onBorderY);
        if (borderMask < 0.001) discard;

        // Warm directional bevel sheen gliding with tilt across the upper-right moulding
        vec2 glintCenter = vec2(0.92 + uTilt.x * 0.14, 0.94 - uTilt.y * 0.12);
        float dSheen = length((vUv - glintCenter) * vec2(1.0, 1.25));
        float sheen = exp(-dSheen * dSheen * 11.0);

        // Secondary subtle diagonal highlight along the top and right bevel edges
        float diag = smoothstep(0.55, 1.0, (vUv.x + vUv.y) * 0.5 + (uTilt.x - uTilt.y) * 0.15);

        // Two understated pinpoint glints near the upper-right frame corner (matching design mockup)
        float tiltEnergy = clamp(length(uTilt) * 1.15 + uHover * 0.65, 0.28, 1.0);
        vec2 p1 = vec2(0.985 - uTilt.x * 0.015, 0.988 + uTilt.y * 0.012);
        vec2 p2 = vec2(0.962 - uTilt.x * 0.022, 0.972 + uTilt.y * 0.018);
        float pin1 = exp(-dot(vUv - p1, vUv - p1) * 5800.0) * 0.72;
        float pin2 = exp(-dot(vUv - p2, vUv - p2) * 8500.0) * 0.48;

        // Fine bevel micro-glint along the top rail
        float topRail = (1.0 - smoothstep(0.0, uBorderFrac.y * 0.9, 1.0 - vUv.y)) *
          exp(-pow((vUv.x - (0.72 + uTilt.x * 0.25)) * 4.5, 2.0)) * 0.22;

        float intensity = borderMask * (
          sheen * 0.22 * tiltEnergy +
          diag * 0.07 * tiltEnergy +
          (pin1 + pin2) * tiltEnergy +
          topRail * tiltEnergy
        );

        vec3 warmGold = mix(vec3(1.0, 0.975, 0.90), vec3(0.96, 0.93, 0.86), uDark);
        gl_FragColor = vec4(warmGold * intensity, intensity);
      }
    `
  });
}
