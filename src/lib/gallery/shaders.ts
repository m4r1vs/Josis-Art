import * as THREE from "three";

/**
 * Lightweight soft contact shadow shader placed behind each framed artwork on the wall.
 * Avoids expensive real-time shadow maps while responding dynamically to frame tilt,
 * lift off the wall, and 3D flip angle (`cosAngle`).
 */
export function createContactShadowMaterial(isDark: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uColor: { value: new THREE.Color(isDark ? 0x050504 : 0x1f1e1c) },
      uOpacity: { value: isDark ? 0.56 : 0.19 },
      uOffset: { value: new THREE.Vector2(0.03, -0.045) },
      uSoftness: { value: 0.14 },
      uCosAngle: { value: 1.0 }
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
      uniform vec2 uOffset;
      uniform float uSoftness;
      uniform float uCosAngle;
      varying vec2 vUv;

      float sdBox(vec2 p, vec2 b) {
        vec2 d = abs(p) - b;
        return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
      }

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0 - uOffset;
        // Narrow horizontally as the frame rotates during a 3D flip
        float halfW = max(0.08, 0.68 * abs(uCosAngle));
        float halfH = 0.68;

        float dist = sdBox(centered, vec2(halfW, halfH));
        // Layered ambient penumbra + tighter contact shadow
        float soft = 1.0 - smoothstep(-0.02, uSoftness * 2.1, dist);
        float contact = 1.0 - smoothstep(-0.02, uSoftness * 0.72, dist);
        float alpha = (soft * 0.55 + contact * 0.45) * uOpacity;

        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });
}

/**
 * Understated interactive edge sparkle shader positioned along the upper-right frame corner.
 * Matches the Stitch design's warm pinpoint museum glint, reacting subtly to focus proximity,
 * pointer position, touch drag, and device orientation tilt.
 */
export function createEdgeSparkleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uIntensity: { value: 0.0 },
      uTime: { value: 0.0 },
      uColor: { value: new THREE.Color(0xfff4d6) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uIntensity;
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);

        // Soft warm pinpoint core + delicate museum cross-glint
        float core = exp(-r * r * 14.0);
        float halo = exp(-r * r * 3.6) * 0.42;
        float crossH = exp(-abs(p.y) * 14.0) * exp(-abs(p.x) * 3.2) * 0.34;
        float crossV = exp(-abs(p.x) * 14.0) * exp(-abs(p.y) * 3.2) * 0.34;

        float shimmer = 0.92 + 0.08 * sin(uTime * 2.4);
        float alpha = (core + halo + crossH + crossV) * uIntensity * shimmer;

        gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.95));
      }
    `
  });
}

/**
 * Subtle gallery wall shader with soft overhead museum spotlight washes that follow
 * the focused artwork, adapting to Museum Alabaster (light) and Archival Charcoal (dark).
 */
export function createGalleryWallMaterial(isDark: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBaseColor: { value: new THREE.Color(isDark ? 0x111110 : 0xf4f3ef) },
      uSpotColor: { value: new THREE.Color(isDark ? 0x1e1d1a : 0xfffdf7) },
      uVignetteColor: { value: new THREE.Color(isDark ? 0x0a0a09 : 0xe9e6de) },
      uFocusX: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBaseColor;
      uniform vec3 uSpotColor;
      uniform vec3 uVignetteColor;
      uniform float uFocusX;
      varying vec3 vWorldPos;

      void main() {
        // Soft overhead spotlight centered slightly above the focused artwork
        float dx = (vWorldPos.x - uFocusX) * 0.32;
        float dy = (vWorldPos.y - 0.85) * 0.42;
        float spot = exp(-(dx * dx + dy * dy));

        // Gentle vertical museum wall gradient (warmer near ceiling wash, grounded near floor)
        float floorFade = smoothstep(-2.4, -0.8, vWorldPos.y);
        vec3 col = mix(uVignetteColor, uBaseColor, 0.55 + 0.45 * floorFade);
        col = mix(col, uSpotColor, spot * 0.68);

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}
