/**
 * Custom WebGL/GLSL shader engine for Boss Encounter (Foundry VTT v14).
 * Prefers PIXI.Mesh + PIXI.Geometry + PIXI.Shader.from (zero outputFrame/DPR bugs),
 * falls back to PIXI.Filter updating filter.uniforms directly, and delegates to
 * fallback-renderer.mjs if WebGL shaders are unavailable or fail to compile.
 */

import { playFallbackEffect, getGroundSortLayer } from "./fallback-renderer.mjs";

const failedMeshTypes = new Set();
const failedFilterTypes = new Set();

function getNowMs() {
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return performance.now();
  }
  return Date.now();
}

function isPhotosensitive() {
  return Boolean(globalThis.canvas?.photosensitiveMode);
}

/**
 * Convert a #rrggbb hex string to a normalized RGB Float32Array [r, g, b] in [0, 1].
 * @param {string} hex
 * @param {[number, number, number]} [fallback=[1, 0.35, 0]]
 * @returns {Float32Array}
 */
export function hexToRgbArray(hex, fallback = [1.0, 0.35, 0.0]) {
  if (typeof hex !== "string") return new Float32Array(fallback);
  const cleaned = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return new Float32Array(fallback);
  const num = Number.parseInt(cleaned, 16);
  return new Float32Array([
    ((num >> 16) & 255) / 255,
    ((num >> 8) & 255) / 255,
    (num & 255) / 255
  ]);
}

/**
 * Safely detect whether WebGL and PIXI are available on Foundry's canvas.
 * @returns {boolean}
 */
export function isWebGLAvailable() {
  const PIXIRef = globalThis.PIXI;
  const renderer = globalThis.canvas?.app?.renderer;
  if (!PIXIRef?.Container || !renderer) {
    return false;
  }
  const hasMesh = Boolean(PIXIRef.Mesh && PIXIRef.Geometry && PIXIRef.Shader?.from);
  const hasFilter = Boolean(PIXIRef.Filter && PIXIRef.Graphics);
  if (!hasMesh && !hasFilter) {
    return false;
  }
  if (renderer.context?.isContextLost?.()) {
    return false;
  }
  if (renderer.gl) {
    return true;
  }
  const webglType = PIXIRef.RENDERER_TYPE?.WEBGL;
  return webglType !== undefined && renderer.type === webglType;
}

const MESH_VERTEX_SHADER = `
precision mediump float;
attribute vec2 aVertexPosition;
attribute vec2 aUv;
uniform mat3 translationMatrix;
uniform mat3 projectionMatrix;
varying vec2 vLocalUv;

void main(void) {
  vLocalUv = aUv;
  gl_Position = vec4((projectionMatrix * translationMatrix * vec3(aVertexPosition, 1.0)).xy, 0.0, 1.0);
}
`;

const FILTER_VERTEX_SHADER_V7 = `
attribute vec2 aVertexPosition;
uniform mat3 projectionMatrix;
uniform vec4 outputFrame;
uniform vec4 inputSize;
uniform vec2 uCenter;
uniform float uScreenRadius;
varying vec2 vLocalUv;
varying vec2 vTextureCoord;

void main(void) {
  vec2 position = aVertexPosition * max(outputFrame.zw, vec2(0.0)) + outputFrame.xy;
  vLocalUv = (position - uCenter) / max(uScreenRadius, 1.0);
  vTextureCoord = aVertexPosition * (outputFrame.zw * inputSize.zw);
  gl_Position = vec4((projectionMatrix * vec3(position, 1.0)).xy, 0.0, 1.0);
}
`;

const GLSL_NOISE_LIB = `
precision mediump float;
varying vec2 vLocalUv;
uniform float uTime;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uIntensity;
uniform float uProgress;
uniform float uScale;
uniform float uPhotosensitive;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    v += amp * valueNoise(p);
    p *= 2.04;
    amp *= 0.5;
  }
  return v;
}
`;

const FRAGMENT_SHADERS = {
  vortex: `${GLSL_NOISE_LIB}
void main(void) {
  vec2 uv = vLocalUv;
  float r = length(uv);
  if (r > 1.0) { gl_FragColor = vec4(0.0); return; }

  float angle = atan(uv.y, uv.x);
  float ease = sin(clamp(uProgress, 0.0, 1.0) * 3.14159265);
  float swirl = angle + (1.0 - r) * 5.2 * uScale - uTime * 2.8;
  float arms = 0.5 + 0.5 * sin(swirl * 3.0 + fbm(uv * 3.5 * uScale + uTime * 0.7) * 4.0);
  float n = fbm(vec2(r * 4.0 * uScale - uTime * 1.4, angle * 1.5));

  float ring = smoothstep(0.96, 0.45, r) * smoothstep(0.05, 0.25, r);
  float core = smoothstep(0.32, 0.0, r) * ease;
  float pattern = pow(arms, 1.7) * ring + n * 0.45 * ring + core * 0.9;

  float photoMod = uPhotosensitive > 0.5 ? 0.45 : 1.0;
  float alpha = clamp(pattern * ease * uIntensity * photoMod, 0.0, 1.0);
  vec3 col = mix(uColorA, uColorB, clamp(arms * 0.75 + core, 0.0, 1.0));
  gl_FragColor = vec4(col * alpha, alpha);
}
`,

  shockwave: `${GLSL_NOISE_LIB}
void main(void) {
  vec2 uv = vLocalUv;
  float r = length(uv);
  if (r > 1.0) { gl_FragColor = vec4(0.0); return; }

  float p = clamp(uProgress, 0.0, 1.0);
  float fade = pow(1.0 - p, 1.2);
  float front = 0.1 + 0.85 * p;
  float angle = atan(uv.y, uv.x);
  float n = fbm(uv * 4.5 * uScale + vec2(uTime * 0.8));

  float wave1 = exp(-pow((r - front) * 14.0, 2.0));
  float wave2 = exp(-pow((r - front * 0.68) * 18.0, 2.0)) * 0.7;
  float rays = pow(abs(cos(angle * 8.0 + n * 2.5)), 5.0) * smoothstep(front + 0.08, 0.05, r);
  float flash = uPhotosensitive > 0.5 ? 0.0 : exp(-r * 5.0) * max(0.0, 1.0 - p * 3.5);

  float photoMod = uPhotosensitive > 0.5 ? 0.45 : 1.0;
  float energy = (wave1 + wave2 + rays * 0.45 + flash * 0.75) * fade * smoothstep(1.0, 0.85, r);
  float alpha = clamp(energy * uIntensity * photoMod, 0.0, 1.0);
  vec3 col = mix(uColorA, uColorB, clamp(wave1 * 0.8 + flash, 0.0, 1.0));
  gl_FragColor = vec4(col * alpha, alpha);
}
`,

  terrain: `${GLSL_NOISE_LIB}
void main(void) {
  vec2 uv = vLocalUv;
  float r = length(uv);
  if (r > 1.0) { gl_FragColor = vec4(0.0); return; }

  float spread = smoothstep(0.0, 0.35, clamp(uProgress, 0.02, 1.0));
  float mask = smoothstep(spread, spread * 0.72, r);
  if (mask <= 0.001) { gl_FragColor = vec4(0.0); return; }

  float angle = atan(uv.y, uv.x);
  float n1 = fbm(uv * 5.2 * uScale + vec2(uTime * 0.14, -uTime * 0.1));
  float n2 = fbm(uv * 10.5 * uScale - vec2(uTime * 0.18));
  float ridge1 = 1.0 - abs(n1 * 2.0 - 1.0);
  float ridge2 = 1.0 - abs(n2 * 2.0 - 1.0);
  float cracks = pow(clamp(ridge1, 0.0, 1.0), 2.4) + pow(clamp(ridge2, 0.0, 1.0), 3.0) * 0.5;

  float rim = exp(-pow((r - spread * 0.90) * 14.0, 2.0)) * 0.95;
  float innerRing = exp(-pow((r - spread * 0.52) * 19.0, 2.0)) * 0.48;
  float wavePhase = 0.5 + 0.5 * sin(r * 16.0 - uTime * 2.6 + angle * 0.0);
  float ripples = smoothstep(0.62, 0.98, wavePhase) * smoothstep(spread * 0.95, 0.1, r) * 0.36;

  float pulse = uPhotosensitive > 0.5 ? 0.9 : (0.82 + 0.18 * sin(uTime * 2.2 + n2 * 4.0));
  float photoMod = uPhotosensitive > 0.5 ? 0.58 : 1.0;
  float baseAura = smoothstep(spread, 0.0, r) * (0.28 + n2 * 0.22) * mask;
  float energy = (cracks * 0.9 + rim + innerRing + ripples + baseAura) * mask * pulse * uIntensity * photoMod;
  float alpha = clamp(energy, 0.0, 0.92);

  vec3 col = mix(uColorA, uColorB, clamp(cracks * 0.85 + rim * 0.9 + innerRing * 0.5, 0.0, 1.0));
  gl_FragColor = vec4(col * alpha, alpha);
}
`,

  dissolve: `${GLSL_NOISE_LIB}
void main(void) {
  vec2 uv = vLocalUv;
  float r = length(uv);
  if (r > 1.0) { gl_FragColor = vec4(0.0); return; }

  float p = clamp(uProgress, 0.0, 1.0);
  float ease = sin(p * 3.14159265);
  vec2 driftUv = uv * (1.0 - p * 0.25) - vec2(0.0, p * 0.22);

  float cell = valueNoise(driftUv * 18.0 * uScale + vec2(uTime * 1.1));
  float cloud = fbm(driftUv * 4.5 * uScale + vec2(0.0, uTime * 0.9));
  float sparks = smoothstep(0.66, 0.92, cell * (1.0 - r * 0.55));
  float edgeGlow = smoothstep(0.35, 0.72, cloud) * (1.0 - r);

  float photoMod = uPhotosensitive > 0.5 ? 0.45 : 1.0;
  float alpha = clamp((sparks * 0.9 + edgeGlow * 0.5) * ease * uIntensity * photoMod, 0.0, 1.0);
  vec3 col = mix(uColorA, uColorB, clamp(sparks * 1.1, 0.0, 1.0));
  gl_FragColor = vec4(col * alpha, alpha);
}
`,

  lightning: `${GLSL_NOISE_LIB}
void main(void) {
  vec2 uv = vLocalUv;
  float r = length(uv);
  if (r > 1.0) { gl_FragColor = vec4(0.0); return; }

  float ease = sin(clamp(uProgress, 0.0, 1.0) * 3.14159265);
  float angle = atan(uv.y, uv.x);
  float timeStep = uPhotosensitive > 0.5 ? uTime * 1.5 : floor(uTime * 14.0) * 0.37;
  float warp = fbm(uv * 6.0 * uScale + vec2(timeStep, -timeStep));

  float boltWave = abs(sin(angle * 6.0 + warp * 7.5));
  float bolts = (0.045 / (boltWave + 0.035)) * smoothstep(0.95, 0.35, r) * smoothstep(0.08, 0.28, r);
  float ring = exp(-pow((r - 0.72 - (warp - 0.5) * 0.14) * 18.0, 2.0));
  float flicker = uPhotosensitive > 0.5 ? 0.82 : (0.65 + 0.35 * abs(sin(uTime * 16.0)));

  float photoMod = uPhotosensitive > 0.5 ? 0.42 : 1.0;
  float alpha = clamp((bolts * 0.65 + ring) * ease * flicker * uIntensity * photoMod, 0.0, 1.0);
  vec3 col = mix(uColorA, uColorB, clamp(bolts * 0.6 + ring * 0.5, 0.0, 1.0));
  gl_FragColor = vec4(col * alpha, alpha);
}
`,

  eclipse: `${GLSL_NOISE_LIB}
void main(void) {
  vec2 uv = vLocalUv;
  float r = length(uv);
  if (r > 1.0) { gl_FragColor = vec4(0.0); return; }

  float ease = sin(clamp(uProgress, 0.0, 1.0) * 3.14159265);
  float n = fbm(uv * 5.0 * uScale - vec2(uTime * 0.6));
  float umbra = smoothstep(0.36, 0.2, r) * 0.8;
  float corona = exp(-pow((r - 0.38 - (n - 0.5) * 0.08) * 14.0, 2.0));
  float halo = smoothstep(0.98, 0.38, r) * smoothstep(0.32, 0.52, r) * n * 0.85;

  float photoMod = uPhotosensitive > 0.5 ? 0.48 : 1.0;
  float glowAlpha = clamp((corona + halo) * ease * uIntensity * photoMod, 0.0, 1.0);
  float umbraAlpha = clamp(umbra * ease * uIntensity * (uPhotosensitive > 0.5 ? 0.6 : 0.9), 0.0, 0.88);
  float alpha = clamp(max(glowAlpha, umbraAlpha), 0.0, 1.0);

  vec3 glowCol = mix(uColorA, uColorB, clamp(corona * 1.1, 0.0, 1.0));
  vec3 finalCol = mix(vec3(0.02, 0.01, 0.05), glowCol, clamp(glowAlpha / max(alpha, 0.001), 0.0, 1.0));
  gl_FragColor = vec4(finalCol * alpha, alpha);
}
`
};

function resolveCanvasLayer(isPersistent) {
  const canvasRef = globalThis.canvas;
  if (!canvasRef) return null;
  if (isPersistent) {
    return canvasRef.primary ?? canvasRef.tiles ?? canvasRef.interface ?? canvasRef.stage ?? null;
  }
  return canvasRef.interface ?? canvasRef.effects ?? canvasRef.stage ?? null;
}

function createMeshEffect(shaderType, effRadius, initialUniforms) {
  const PIXIRef = globalThis.PIXI;
  if (
    failedMeshTypes.has(shaderType) ||
    !PIXIRef?.Mesh ||
    !PIXIRef?.Geometry ||
    !PIXIRef?.Shader?.from
  ) {
    return null;
  }

  const fragmentSrc = FRAGMENT_SHADERS[shaderType] ?? FRAGMENT_SHADERS.shockwave;
  let geometry = null;
  let shader = null;
  try {
    geometry = new PIXIRef.Geometry()
      .addAttribute(
        "aVertexPosition",
        [
          -effRadius, -effRadius,
          effRadius, -effRadius,
          effRadius, effRadius,
          -effRadius, effRadius
        ],
        2
      )
      .addAttribute("aUv", [-1, -1, 1, -1, 1, 1, -1, 1], 2)
      .addIndex([0, 1, 2, 0, 2, 3]);

    shader = PIXIRef.Shader.from(MESH_VERTEX_SHADER, fragmentSrc, initialUniforms);
    const resolvedUniforms = shader?.resources?.uniforms?.uniforms ?? shader?.uniforms ?? null;
    if (!resolvedUniforms) {
      throw new Error("Shader uniforms unavailable");
    }
    const mesh = new PIXIRef.Mesh(geometry, shader);
    mesh.blendMode = PIXIRef.BLEND_MODES?.NORMAL ?? 0;
    mesh.eventMode = "none";

    return {
      displayObject: mesh,
      uniforms: resolvedUniforms,
      dispose: () => {
        try {
          geometry.dispose?.();
          geometry.destroy?.();
        } catch {
          // Ignore geometry teardown errors
        }
        try {
          shader.destroy?.();
        } catch {
          // Ignore shader teardown errors
        }
      }
    };
  } catch {
    failedMeshTypes.add(shaderType);
    try {
      geometry?.destroy?.();
      shader?.destroy?.();
    } catch {
      // Ignore cleanup errors
    }
    return null;
  }
}

function createFilterEffect(shaderType, effRadius, initialUniforms, container) {
  const PIXIRef = globalThis.PIXI;
  if (
    failedFilterTypes.has(shaderType) ||
    !PIXIRef?.Filter ||
    !PIXIRef?.Graphics
  ) {
    return null;
  }

  const fragmentSrc = FRAGMENT_SHADERS[shaderType] ?? FRAGMENT_SHADERS.shockwave;
  try {
    const filter = new PIXIRef.Filter(FILTER_VERTEX_SHADER_V7, fragmentSrc, initialUniforms);
    filter.autoFit = false;
    const filterUniforms = filter.uniforms ?? initialUniforms;

    const graphics = new PIXIRef.Graphics();
    graphics.beginFill(0x000000, 0.001);
    graphics.drawRect(-effRadius, -effRadius, effRadius * 2, effRadius * 2);
    graphics.endFill();
    graphics.filters = [filter];

    return {
      displayObject: graphics,
      uniforms: filterUniforms,
      syncWorldUniforms: () => {
        if (!container?.worldTransform) return;
        const wt = container.worldTransform;
        if (filterUniforms.uCenter) {
          filterUniforms.uCenter[0] = wt.tx;
          filterUniforms.uCenter[1] = wt.ty;
        }
        const worldScale = Math.hypot(wt.a, wt.b) || globalThis.canvas?.stage?.scale?.x || 1;
        filterUniforms.uScreenRadius = effRadius * worldScale;
      },
      dispose: () => {
        try {
          graphics.filters = null;
          filter.destroy?.();
        } catch {
          // Ignore filter teardown errors
        }
      }
    };
  } catch {
    failedFilterTypes.add(shaderType);
    return null;
  }
}

/**
 * Play a procedural WebGL shader effect (transient or persistent terrain),
 * automatically falling back to 2D PIXI.Graphics if WebGL is unavailable or fails.
 * @param {object} options
 * @returns {{ container: object|null, destroy: Function, finished: Promise<void>, isFallback: boolean }}
 */
export function playShaderEffect({
  preset,
  x = 0,
  y = 0,
  radius = 180,
  intensity = 1.0,
  durationMs = 1600,
  isPersistent = false,
  elevation = 0,
  forceFallback = false,
  onComplete = null
} = {}) {
  const parentLayer = resolveCanvasLayer(isPersistent);
  if (!parentLayer) {
    if (typeof onComplete === "function") onComplete();
    return { container: null, destroy() {}, finished: Promise.resolve(), isFallback: true };
  }

  const shaderType = preset?.shaderType ?? "shockwave";
  const effRadius = Math.max(24, radius * (Number(preset?.scale) || 1.0));
  const clampedIntensity = Math.max(0.05, Math.min(2.0, Number(intensity) || 1.0));

  if (
    forceFallback ||
    !isWebGLAvailable() ||
    (failedMeshTypes.has(shaderType) && failedFilterTypes.has(shaderType))
  ) {
    const fb = playFallbackEffect({
      preset,
      parentLayer,
      x,
      y,
      radius,
      intensity: clampedIntensity,
      durationMs,
      isPersistent,
      elevation,
      onComplete
    });
    return { ...fb, isFallback: true };
  }

  const PIXIRef = globalThis.PIXI;
  const initialUniforms = {
    uTime: 0.0,
    uColorA: hexToRgbArray(preset?.primaryColor, [1.0, 0.35, 0.0]),
    uColorB: hexToRgbArray(preset?.secondaryColor, [1.0, 0.85, 0.2]),
    uIntensity: clampedIntensity,
    uProgress: isPersistent ? 0.05 : 0.02,
    uScale: Math.max(0.25, Number(preset?.scale) || 1.0),
    uPhotosensitive: isPhotosensitive() ? 1.0 : 0.0,
    uCenter: new Float32Array([x, y]),
    uScreenRadius: effRadius
  };

  let container = null;
  let impl = null;
  let destroyed = false;
  let resolveFinished;
  const finished = new Promise((resolve) => {
    resolveFinished = resolve;
  });

  const ticker = globalThis.canvas?.app?.ticker ?? null;
  const speed = Math.max(0.1, Number(preset?.speed) || 1.0);
  const safeDuration = Math.max(200, durationMs);
  const startMs = getNowMs();

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    if (ticker) {
      ticker.remove(onTick);
    }
    impl?.dispose?.();
    try {
      if (container?.parent) {
        container.parent.removeChild(container);
      }
      container?.destroy?.({ children: true });
    } catch {
      // Ignore container teardown errors
    }
    if (typeof onComplete === "function") {
      onComplete();
    }
    resolveFinished();
  };

  const onTick = () => {
    if (destroyed || !impl) return;
    const elapsedMs = getNowMs() - startMs;
    const targetUniforms = impl.uniforms;
    targetUniforms.uTime = (elapsedMs / 1000) * speed;
    targetUniforms.uProgress = isPersistent
      ? Math.min(1.0, Math.max(0.05, elapsedMs / 800))
      : Math.min(1.0, Math.max(0.02, elapsedMs / safeDuration));
    targetUniforms.uPhotosensitive = isPhotosensitive() ? 1.0 : 0.0;
    targetUniforms.uIntensity = clampedIntensity;
    impl.syncWorldUniforms?.();

    if (!isPersistent && elapsedMs >= safeDuration) {
      destroy();
    }
  };

  try {
    container = new PIXIRef.Container();
    container.x = x;
    container.y = y;
    container.eventMode = "none";
    container.interactiveChildren = false;

    if (isPersistent) {
      const groundSortLayer = getGroundSortLayer();
      container.elevation = elevation;
      container.sortLayer = groundSortLayer;
      container.sort = -100;
      container.zIndex = 50;
    } else {
      container.zIndex = 900;
    }

    impl =
      createMeshEffect(shaderType, effRadius, initialUniforms) ??
      createFilterEffect(shaderType, effRadius, initialUniforms, container);

    if (!impl) {
      destroy();
      const fb = playFallbackEffect({
        preset,
        parentLayer,
        x,
        y,
        radius,
        intensity: clampedIntensity,
        durationMs,
        isPersistent,
        elevation,
        onComplete
      });
      return { ...fb, isFallback: true };
    }

    if (isPersistent && impl.displayObject) {
      impl.displayObject.elevation = container.elevation;
      impl.displayObject.sortLayer = container.sortLayer;
    }

    container.addChild(impl.displayObject);
    try {
      if (parentLayer.sortableChildren !== true) {
        parentLayer.sortableChildren = true;
      }
    } catch {
      // Ignore read-only sortableChildren implementations
    }
    parentLayer.addChild(container);
    parentLayer.sortChildren?.();

    impl.syncWorldUniforms?.();

    if (ticker) {
      ticker.add(onTick);
    } else if (!isPersistent) {
      globalThis.setTimeout(destroy, safeDuration);
    }
  } catch {
    failedMeshTypes.add(shaderType);
    destroy();
    const fb = playFallbackEffect({
      preset,
      parentLayer,
      x,
      y,
      radius,
      intensity: clampedIntensity,
      durationMs,
      isPersistent,
      elevation,
      onComplete
    });
    return { ...fb, isFallback: true };
  }

  return { container, destroy, finished, isFallback: false };
}
