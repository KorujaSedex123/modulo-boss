/**
 * Soulsborne/MMO Telegraphed AoE ground danger zone renderer for Foundry VTT v14.
 * Supports "circle", "cone", and "line" shapes rendered via PIXI.Graphics on
 * PrimaryCanvasGroup between ground terrain (650) and tokens (700).
 * Respects canvas.photosensitiveMode and cleans up all PIXI/ticker resources.
 */

import { hexToPixiInt } from "./fallback-renderer.mjs";

export const TELEGRAPH_SHAPES = Object.freeze(["circle", "cone", "line"]);

function getNowMs() {
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return performance.now();
  }
  return Date.now();
}

function isPhotosensitive() {
  return Boolean(globalThis.canvas?.photosensitiveMode);
}

function getTelegraphSortLayer() {
  const tokensLayer =
    globalThis.PrimaryCanvasGroup?.SORT_LAYERS?.TOKENS ??
    globalThis.canvas?.primary?.constructor?.SORT_LAYERS?.TOKENS ??
    700;
  return tokensLayer - 45;
}

/**
 * Normalize and clamp telegraphed AoE options.
 * Safe to call in Node without Foundry or browser globals.
 * @param {object} [options]
 * @returns {object}
 */
export function normalizeTelegraphOptions(options = {}) {
  const src = options && typeof options === "object" ? options : {};
  const rawShape = typeof src.shape === "string" ? src.shape.trim().toLowerCase() : "circle";
  const shape = TELEGRAPH_SHAPES.includes(rawShape) ? rawShape : "circle";

  const x = Number.isFinite(Number(src.x)) ? Number(src.x) : 0;
  const y = Number.isFinite(Number(src.y)) ? Number(src.y) : 0;
  const radius = Number.isFinite(Number(src.radius)) && Number(src.radius) > 0 ? Number(src.radius) : 220;

  const rawAngle = Number.isFinite(Number(src.angle)) ? Number(src.angle) : 60;
  const angle = Math.max(10, Math.min(360, rawAngle));

  const direction = Number.isFinite(Number(src.direction)) ? Number(src.direction) : 0;
  const width = Number.isFinite(Number(src.width)) && Number(src.width) > 0 ? Number(src.width) : 100;
  const length =
    Number.isFinite(Number(src.length)) && Number(src.length) > 0 ? Number(src.length) : radius * 1.8;

  const color = typeof src.color === "string" && /^#[0-9a-fA-F]{6}$/.test(src.color.trim())
    ? src.color.trim()
    : "#ef4444";
  const accentColor =
    typeof src.accentColor === "string" && /^#[0-9a-fA-F]{6}$/.test(src.accentColor.trim())
      ? src.accentColor.trim()
      : "#fbbf24";

  const rawDuration = Number.isFinite(Number(src.durationMs)) ? Number(src.durationMs) : 2600;
  const durationMs = Math.max(400, rawDuration);
  const label = typeof src.label === "string" ? src.label.trim() : "";
  const elevation = Number.isFinite(Number(src.elevation)) ? Number(src.elevation) : 0;

  return {
    shape,
    x,
    y,
    radius,
    angle,
    direction,
    width,
    length,
    color,
    accentColor,
    durationMs,
    label,
    elevation
  };
}

function drawCircleTelegraph(g, opts, progress, baseColor, accentColor, impactFlash, photosensitive) {
  const fillAlpha = (photosensitive ? 0.12 : 0.16) + (impactFlash ? 0.28 : 0);
  const strokeAlpha = photosensitive ? 0.72 : 0.92;
  const activeColor = impactFlash ? accentColor : baseColor;

  g.lineStyle(Math.max(2.5, opts.radius * 0.02), activeColor, strokeAlpha);
  g.beginFill(baseColor, fillAlpha);
  g.drawCircle(0, 0, opts.radius);
  g.endFill();

  const innerR = Math.max(2, opts.radius * progress);
  g.lineStyle(Math.max(2, opts.radius * 0.015), accentColor, impactFlash ? 0.95 : 0.75);
  g.beginFill(activeColor, (photosensitive ? 0.14 : 0.24) + progress * 0.16);
  g.drawCircle(0, 0, innerR);
  g.endFill();
}

function drawConePath(g, radius, startAngle, endAngle) {
  g.moveTo(0, 0);
  g.lineTo(Math.cos(startAngle) * radius, Math.sin(startAngle) * radius);
  g.arc(0, 0, radius, startAngle, endAngle);
  g.lineTo(0, 0);
  g.closePath?.();
}

function drawConeTelegraph(g, opts, progress, baseColor, accentColor, impactFlash, photosensitive) {
  const dirRad = (opts.direction * Math.PI) / 180;
  const halfRad = ((opts.angle * Math.PI) / 180) / 2;
  const startA = dirRad - halfRad;
  const endA = dirRad + halfRad;

  const fillAlpha = (photosensitive ? 0.12 : 0.16) + (impactFlash ? 0.28 : 0);
  const strokeAlpha = photosensitive ? 0.72 : 0.92;
  const activeColor = impactFlash ? accentColor : baseColor;

  g.lineStyle(Math.max(2.5, opts.radius * 0.02), activeColor, strokeAlpha);
  g.beginFill(baseColor, fillAlpha);
  drawConePath(g, opts.radius, startA, endA);
  g.endFill();

  const innerR = Math.max(4, opts.radius * progress);
  g.lineStyle(Math.max(2, opts.radius * 0.014), accentColor, impactFlash ? 0.95 : 0.78);
  g.beginFill(activeColor, (photosensitive ? 0.14 : 0.24) + progress * 0.16);
  drawConePath(g, innerR, startA, endA);
  g.endFill();
}

function drawBeamPoly(g, dirRad, length, halfWidth) {
  const fx = Math.cos(dirRad);
  const fy = Math.sin(dirRad);
  const px = -fy * halfWidth;
  const py = fx * halfWidth;
  const ex = fx * length;
  const ey = fy * length;

  g.moveTo(px, py);
  g.lineTo(ex + px, ey + py);
  g.lineTo(ex - px, ey - py);
  g.lineTo(-px, -py);
  g.closePath?.();
}

function drawLineTelegraph(g, opts, progress, baseColor, accentColor, impactFlash, photosensitive) {
  const dirRad = (opts.direction * Math.PI) / 180;
  const halfW = opts.width / 2;
  const fillAlpha = (photosensitive ? 0.12 : 0.16) + (impactFlash ? 0.28 : 0);
  const strokeAlpha = photosensitive ? 0.72 : 0.92;
  const activeColor = impactFlash ? accentColor : baseColor;

  g.lineStyle(Math.max(2.5, opts.width * 0.03), activeColor, strokeAlpha);
  g.beginFill(baseColor, fillAlpha);
  drawBeamPoly(g, dirRad, opts.length, halfW);
  g.endFill();

  const innerLen = Math.max(4, opts.length * progress);
  g.lineStyle(Math.max(2, opts.width * 0.022), accentColor, impactFlash ? 0.95 : 0.78);
  g.beginFill(activeColor, (photosensitive ? 0.14 : 0.24) + progress * 0.16);
  drawBeamPoly(g, dirRad, innerLen, halfW * 0.88);
  g.endFill();
}

/**
 * Play a telegraphed AoE ground indicator on Foundry's canvas.
 * Safe no-op outside Foundry / browser environments.
 * @param {object} [options]
 * @returns {{ container: object|null, destroy: Function, finished: Promise<void> }}
 */
export function playTelegraphEffect(options = {}) {
  const opts = normalizeTelegraphOptions(options);
  const onComplete = typeof options?.onComplete === "function" ? options.onComplete : null;
  const PIXIRef = globalThis.PIXI;
  const parentLayer =
    globalThis.canvas?.primary ?? globalThis.canvas?.interface ?? globalThis.canvas?.stage ?? null;

  if (!parentLayer || !PIXIRef?.Container || !PIXIRef?.Graphics) {
    onComplete?.();
    return { container: null, destroy() {}, finished: Promise.resolve() };
  }

  const telegraphSortLayer = getTelegraphSortLayer();
  const container = new PIXIRef.Container();
  container.x = opts.x;
  container.y = opts.y;
  container.elevation = opts.elevation;
  container.sortLayer = telegraphSortLayer;
  container.sort = 0;
  container.zIndex = 60;
  container.eventMode = "none";
  container.interactiveChildren = false;

  const graphics = new PIXIRef.Graphics();
  graphics.elevation = opts.elevation;
  graphics.sortLayer = telegraphSortLayer;
  container.addChild(graphics);

  if (opts.label && typeof PIXIRef.Text === "function") {
    const dirRad = (opts.direction * Math.PI) / 180;
    const labelObj = new PIXIRef.Text(opts.label, {
      fontFamily: "Signika, sans-serif",
      fontSize: 18,
      fontWeight: "bold",
      fill: opts.accentColor,
      stroke: "#0b0807",
      strokeThickness: 4,
      align: "center"
    });
    labelObj.anchor?.set?.(0.5);
    if (opts.shape === "cone") {
      labelObj.x = Math.cos(dirRad) * opts.radius * 0.55;
      labelObj.y = Math.sin(dirRad) * opts.radius * 0.55;
    } else if (opts.shape === "line") {
      labelObj.x = Math.cos(dirRad) * opts.length * 0.5;
      labelObj.y = Math.sin(dirRad) * opts.length * 0.5;
    }
    labelObj.elevation = opts.elevation;
    labelObj.sortLayer = telegraphSortLayer;
    container.addChild(labelObj);
  }

  try {
    if (parentLayer.sortableChildren !== true) {
      parentLayer.sortableChildren = true;
    }
  } catch {
    // Ignore read-only sortableChildren implementations
  }
  parentLayer.addChild(container);
  parentLayer.sortChildren?.();

  const baseColor = hexToPixiInt(opts.color, 0xef4444);
  const accentColor = hexToPixiInt(opts.accentColor, 0xfbbf24);
  const ticker = globalThis.canvas?.app?.ticker ?? null;
  const startMs = getNowMs();

  let destroyed = false;
  let rafId = null;
  let timeoutId = null;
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
    if (timeoutId !== null) {
      globalThis.clearTimeout(timeoutId);
      timeoutId = null;
    }
    try {
      if (container.parent) {
        container.parent.removeChild(container);
      }
      container.destroy({ children: true });
    } catch {
      // Ignore cleanup errors if canvas tore down
    }
    onComplete?.();
    resolveFinished();
  };

  const renderFrame = () => {
    if (destroyed) return;
    const elapsedMs = getNowMs() - startMs;
    const progress = Math.max(0.02, Math.min(1, elapsedMs / opts.durationMs));
    const photosensitive = isPhotosensitive();
    const impactFlash = !photosensitive && progress >= 0.94;

    graphics.clear();
    if (opts.shape === "cone") {
      drawConeTelegraph(graphics, opts, progress, baseColor, accentColor, impactFlash, photosensitive);
    } else if (opts.shape === "line") {
      drawLineTelegraph(graphics, opts, progress, baseColor, accentColor, impactFlash, photosensitive);
    } else {
      drawCircleTelegraph(graphics, opts, progress, baseColor, accentColor, impactFlash, photosensitive);
    }

    if (elapsedMs >= opts.durationMs) {
      destroy();
    }
  };

  const onTick = () => renderFrame();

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
    timeoutId = globalThis.setTimeout(destroy, opts.durationMs);
  }

  renderFrame();
  return { container, destroy, finished };
}
