/**
 * 2D PIXI.Graphics procedural fallback renderer for Boss Encounter FX.
 * Used when WebGL shader compilation fails, WebGL is unavailable, or GPU shaders
 * are disabled. Respects Foundry canvas.photosensitiveMode and cleans up all
 * PIXI resources and ticker listeners on completion or destruction.
 */

/**
 * Compute PrimaryCanvasGroup sortLayer strictly above TILES (500) and below TOKENS (700).
 * @returns {number}
 */
export function getGroundSortLayer() {
  const tokensLayer =
    globalThis.PrimaryCanvasGroup?.SORT_LAYERS?.TOKENS ??
    globalThis.canvas?.primary?.constructor?.SORT_LAYERS?.TOKENS ??
    700;
  return tokensLayer - 50;
}

/**
 * Parse a #rrggbb hex string into a 24-bit integer color for PIXI.
 * @param {string} hex
 * @param {number} [fallback=0xff6600]
 * @returns {number}
 */
export function hexToPixiInt(hex, fallback = 0xff6600) {
  if (typeof hex !== "string") return fallback;
  const cleaned = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return fallback;
  return Number.parseInt(cleaned, 16);
}

function getNowMs() {
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return performance.now();
  }
  return Date.now();
}

function getTicker() {
  return globalThis.canvas?.app?.ticker ?? null;
}

function isPhotosensitive() {
  return Boolean(globalThis.canvas?.photosensitiveMode);
}

function drawVortex(g, progress, elapsedSec, radius, colorA, colorB, intensity, photosensitive) {
  const ease = Math.sin(Math.min(1, progress) * Math.PI);
  const pulse = photosensitive ? 0.85 : 0.75 + 0.25 * Math.sin(elapsedSec * 4.5);
  const alphaBase = Math.min(0.85, intensity * ease * pulse * (photosensitive ? 0.5 : 1));
  if (alphaBase <= 0.005) return;

  const rings = 4;
  for (let i = 0; i < rings; i++) {
    const t = (i + 1) / rings;
    const r = radius * (0.2 + 0.75 * t) * (0.85 + 0.15 * ease);
    const angleOffset = elapsedSec * (2.2 - i * 0.35) * (i % 2 === 0 ? 1 : -1);
    const color = i % 2 === 0 ? colorA : colorB;
    g.lineStyle(Math.max(2, (6 - i) * (radius / 140)), color, alphaBase * (1 - t * 0.35));
    g.arc(0, 0, r, angleOffset, angleOffset + Math.PI * 1.45);
  }

  g.lineStyle(0);
  g.beginFill(colorB, alphaBase * 0.35);
  g.drawCircle(0, 0, radius * 0.22 * ease);
  g.endFill();
}

function drawShockwave(g, progress, elapsedSec, radius, colorA, colorB, intensity, photosensitive) {
  const p = Math.max(0, Math.min(1, progress));
  const fade = Math.pow(1 - p, 1.3);
  const alphaBase = Math.min(0.9, intensity * fade * (photosensitive ? 0.45 : 1));
  if (alphaBase <= 0.005) return;

  const r1 = radius * (0.12 + 0.88 * p);
  const r2 = radius * (0.05 + 0.68 * p);

  g.lineStyle(Math.max(3, radius * 0.08 * (1 - p * 0.5)), colorA, alphaBase);
  g.drawCircle(0, 0, r1);

  g.lineStyle(Math.max(2, radius * 0.04), colorB, alphaBase * 0.9);
  g.drawCircle(0, 0, r2);

  // Radial flare rays (dampened in photosensitive mode)
  const rayCount = 12;
  const rayAlpha = alphaBase * (photosensitive ? 0.25 : 0.55);
  g.lineStyle(Math.max(1.5, radius * 0.025), colorB, rayAlpha);
  for (let i = 0; i < rayCount; i++) {
    const angle = (i / rayCount) * Math.PI * 2 + elapsedSec * 0.4;
    const inner = r2 * 0.45;
    const outer = r1 * (i % 2 === 0 ? 1.05 : 0.85);
    g.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    g.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
  }
}

function drawTerrain(g, progress, elapsedSec, radius, colorA, colorB, intensity, photosensitive) {
  const spread = Math.min(1, Math.max(0.05, progress));
  const breathe = photosensitive ? 0.9 : 0.8 + 0.2 * Math.sin(elapsedSec * 2.0);
  const alphaBase = Math.min(0.9, intensity * breathe * (photosensitive ? 0.55 : 0.92));
  if (alphaBase <= 0.005) return;

  const r = radius * spread;
  const rot = photosensitive ? 0.25 : elapsedSec * 0.35;

  // Pulsing inner core floor aura
  g.lineStyle(0);
  g.beginFill(colorA, alphaBase * 0.24);
  g.drawCircle(0, 0, r);
  g.endFill();

  g.beginFill(colorB, alphaBase * 0.16);
  g.drawCircle(0, 0, r * 0.52);
  g.endFill();

  // Concentric glowing boundary & inner rings
  g.lineStyle(Math.max(3, radius * 0.032), colorB, alphaBase * 0.9);
  g.drawCircle(0, 0, r * 0.94);

  g.lineStyle(Math.max(2, radius * 0.02), colorA, alphaBase * 0.72);
  g.drawCircle(0, 0, r * 0.72);

  g.lineStyle(Math.max(1.5, radius * 0.016), colorB, alphaBase * 0.58);
  g.drawCircle(0, 0, r * 0.44);

  // Rotating geometric arcane markings (hexagram / dual triangles)
  for (let poly = 0; poly < 2; poly++) {
    const polyOffset = rot * (poly === 0 ? 1 : -1) + (poly * Math.PI) / 3;
    const polyR = r * (poly === 0 ? 0.84 : 0.62);
    g.lineStyle(Math.max(1.5, radius * 0.014), poly === 0 ? colorB : colorA, alphaBase * 0.5);
    for (let v = 0; v <= 3; v++) {
      const a = polyOffset + (v * Math.PI * 2) / 3;
      const px = Math.cos(a) * polyR;
      const py = Math.sin(a) * polyR;
      if (v === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
  }

  // Pulsing radial fissures & branching veins
  const crackCount = 8;
  for (let i = 0; i < crackCount; i++) {
    const baseAngle = (i / crackCount) * Math.PI * 2 + 0.31;
    const pulseShift = photosensitive ? 0 : Math.sin(elapsedSec * 2.2 + i) * 0.08;
    g.lineStyle(Math.max(2.5, radius * 0.024), i % 2 === 0 ? colorB : colorA, alphaBase * 0.88);
    g.moveTo(Math.cos(baseAngle) * r * 0.1, Math.sin(baseAngle) * r * 0.1);
    const midAngle = baseAngle + Math.sin(i * 2.1) * 0.22 + pulseShift;
    const midR = r * 0.52;
    g.lineTo(Math.cos(midAngle) * midR, Math.sin(midAngle) * midR);
    const endAngle = baseAngle - Math.cos(i * 1.7) * 0.18;
    g.lineTo(Math.cos(endAngle) * r * 0.92, Math.sin(endAngle) * r * 0.92);

    // Secondary branch
    const branchAngle = midAngle + (i % 2 === 0 ? 0.38 : -0.38);
    g.lineStyle(Math.max(1.5, radius * 0.014), colorB, alphaBase * 0.62);
    g.moveTo(Math.cos(midAngle) * midR, Math.sin(midAngle) * midR);
    g.lineTo(Math.cos(branchAngle) * r * 0.78, Math.sin(branchAngle) * r * 0.78);
  }

  // Rising ground embers / sparks
  const sparkCount = 12;
  g.lineStyle(0);
  for (let i = 0; i < sparkCount; i++) {
    const seed = (i * 0.6180339) % 1;
    const orbit = (i / sparkCount) * Math.PI * 2 + (photosensitive ? 0 : elapsedSec * 0.45);
    const dist = r * (0.28 + 0.62 * seed);
    const lift = photosensitive ? 0 : ((elapsedSec * 0.4 + seed) % 1) * r * 0.08;
    const sx = Math.cos(orbit) * dist;
    const sy = Math.sin(orbit) * dist - lift;
    const sr = Math.max(2, radius * (0.015 + 0.014 * seed));
    g.beginFill(i % 2 === 0 ? colorB : colorA, alphaBase * (0.45 + 0.45 * (1 - seed)));
    g.drawCircle(sx, sy, sr);
    g.endFill();
  }
}

function drawDissolve(g, progress, elapsedSec, radius, colorA, colorB, intensity, photosensitive) {
  const p = Math.max(0, Math.min(1, progress));
  const fade = Math.sin(p * Math.PI);
  const alphaBase = Math.min(0.85, intensity * fade * (photosensitive ? 0.5 : 1));
  if (alphaBase <= 0.005) return;

  const particleCount = 28;
  g.lineStyle(0);
  for (let i = 0; i < particleCount; i++) {
    const seed = (i * 1.6180339) % 1;
    const angle = i * 2.39996 + elapsedSec * 0.5;
    const dist = radius * (0.15 + 0.85 * ((p * 0.85 + seed * 0.4) % 1));
    const px = Math.cos(angle) * dist;
    const py = Math.sin(angle) * dist - p * radius * 0.18;
    const size = Math.max(2, radius * (0.025 + 0.03 * (1 - seed)));
    const color = i % 3 === 0 ? colorB : colorA;
    g.beginFill(color, alphaBase * (1 - dist / (radius * 1.15)));
    g.drawCircle(px, py, size);
    g.endFill();
  }
}

function drawLightning(g, progress, elapsedSec, radius, colorA, colorB, intensity, photosensitive) {
  const ease = Math.sin(Math.min(1, progress) * Math.PI);
  const flicker = photosensitive
    ? 0.85
    : 0.65 + 0.35 * Math.abs(Math.sin(elapsedSec * 14.0));
  const alphaBase = Math.min(0.9, intensity * ease * flicker * (photosensitive ? 0.45 : 1));
  if (alphaBase <= 0.005) return;

  g.lineStyle(Math.max(2, radius * 0.03), colorA, alphaBase * 0.85);
  g.drawCircle(0, 0, radius * (0.68 + 0.12 * ease));

  const bolts = 6;
  const jitterStep = photosensitive ? 0.15 : Math.floor(elapsedSec * 12);
  for (let i = 0; i < bolts; i++) {
    const angle = (i / bolts) * Math.PI * 2 + jitterStep * 0.37;
    g.lineStyle(Math.max(1.5, radius * 0.024), colorB, alphaBase);
    g.moveTo(Math.cos(angle) * radius * 0.15, Math.sin(angle) * radius * 0.15);
    for (let s = 1; s <= 3; s++) {
      const frac = 0.15 + (s / 3) * 0.78;
      const offset = Math.sin(i * 7.3 + s * 4.1 + jitterStep) * 0.24;
      g.lineTo(
        Math.cos(angle + offset) * radius * frac,
        Math.sin(angle + offset) * radius * frac
      );
    }
  }
}

function drawEclipse(g, progress, elapsedSec, radius, colorA, colorB, intensity, photosensitive) {
  const ease = Math.sin(Math.min(1, progress) * Math.PI);
  const pulse = photosensitive ? 0.9 : 0.8 + 0.2 * Math.sin(elapsedSec * 3.0);
  const alphaBase = Math.min(0.85, intensity * ease * pulse * (photosensitive ? 0.5 : 1));
  if (alphaBase <= 0.005) return;

  g.lineStyle(0);
  g.beginFill(0x05050a, alphaBase * 0.75);
  g.drawCircle(0, 0, radius * 0.38);
  g.endFill();

  g.lineStyle(Math.max(3, radius * 0.06), colorB, alphaBase);
  g.drawCircle(0, 0, radius * 0.42);

  g.lineStyle(Math.max(2, radius * 0.03), colorA, alphaBase * 0.7);
  g.drawCircle(0, 0, radius * (0.65 + 0.25 * ease));
}

const DRAW_BY_TYPE = {
  vortex: drawVortex,
  shockwave: drawShockwave,
  terrain: drawTerrain,
  dissolve: drawDissolve,
  lightning: drawLightning,
  eclipse: drawEclipse
};

/**
 * Play a 2D PIXI.Graphics procedural effect as fallback when WebGL shaders are disabled/unavailable.
 * @param {object} options
 * @returns {{ container: object|null, destroy: Function, finished: Promise<void> }}
 */
export function playFallbackEffect({
  preset,
  parentLayer,
  x = 0,
  y = 0,
  radius = 180,
  intensity = 1.0,
  durationMs = 1600,
  isPersistent = false,
  elevation = 0,
  onComplete = null
} = {}) {
  const PIXIRef = globalThis.PIXI;
  if (!PIXIRef?.Graphics || !PIXIRef?.Container || !parentLayer) {
    if (typeof onComplete === "function") onComplete();
    return { container: null, destroy() {}, finished: Promise.resolve() };
  }

  const container = new PIXIRef.Container();
  container.x = x;
  container.y = y;
  container.eventMode = "none";
  container.interactiveChildren = false;
  const graphics = new PIXIRef.Graphics();
  if (isPersistent) {
    const groundSortLayer = getGroundSortLayer();
    container.elevation = elevation;
    container.sortLayer = groundSortLayer;
    container.sort = -100;
    container.zIndex = 50;
    graphics.elevation = elevation;
    graphics.sortLayer = groundSortLayer;
  } else {
    container.zIndex = 900;
  }

  container.addChild(graphics);
  try {
    if (parentLayer.sortableChildren !== true) {
      parentLayer.sortableChildren = true;
    }
  } catch {
    // Ignore read-only sortableChildren implementations
  }
  parentLayer.addChild(container);
  parentLayer.sortChildren?.();

  const colorA = hexToPixiInt(preset?.primaryColor, 0xff5500);
  const colorB = hexToPixiInt(preset?.secondaryColor, 0xffcc44);
  const speed = Math.max(0.1, Number(preset?.speed) || 1.0);
  const effRadius = Math.max(24, radius * (Number(preset?.scale) || 1.0));
  const drawFn = DRAW_BY_TYPE[preset?.shaderType] ?? drawShockwave;
  const startMs = getNowMs();
  const safeDuration = Math.max(200, durationMs);
  const ticker = getTicker();

  let destroyed = false;
  let rafId = null;
  let resolveFinished;
  const finished = new Promise((resolve) => {
    resolveFinished = resolve;
  });

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    if (ticker) {
      ticker.remove(onTick);
    }
    if (rafId !== null && typeof globalThis.cancelAnimationFrame === "function") {
      globalThis.cancelAnimationFrame(rafId);
      rafId = null;
    }
    try {
      if (container.parent) {
        container.parent.removeChild(container);
      }
      container.destroy({ children: true });
    } catch {
      // Ignore cleanup errors if canvas tore down mid-effect
    }
    if (typeof onComplete === "function") {
      onComplete();
    }
    resolveFinished();
  };

  const renderFrame = () => {
    if (destroyed) return;
    const elapsedMs = getNowMs() - startMs;
    const elapsedSec = (elapsedMs / 1000) * speed;
    const progress = isPersistent
      ? Math.min(1, elapsedMs / 750)
      : Math.min(1, elapsedMs / safeDuration);

    graphics.clear();
    drawFn(graphics, progress, elapsedSec, effRadius, colorA, colorB, intensity, isPhotosensitive());

    if (!isPersistent && elapsedMs >= safeDuration) {
      destroy();
    }
  };

  const onTick = () => {
    renderFrame();
  };

  if (ticker) {
    ticker.add(onTick);
  } else if (typeof globalThis.requestAnimationFrame === "function") {
    const loop = () => {
      if (destroyed) return;
      renderFrame();
      if (!destroyed) rafId = globalThis.requestAnimationFrame(loop);
    };
    rafId = globalThis.requestAnimationFrame(loop);
  } else {
    renderFrame();
    if (!isPersistent) destroy();
  }

  renderFrame();
  return { container, destroy, finished };
}
