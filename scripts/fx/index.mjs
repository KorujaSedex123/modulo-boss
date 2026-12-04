/**
 * Public entry point for Boss Encounter FX subsystem.
 * Re-exports the preset catalog/helpers and exposes BossFxEngine.
 */

import { FX_CATALOG, getPresetById, getPresetsByCategory } from "./shader-presets.mjs";
import { playShaderEffect } from "./shader-engine.mjs";
import { triggerScreenShake as runScreenShake, stopScreenShake } from "./screen-shake.mjs";
import { playWebmOverlay } from "./webm-overlay.mjs";
import { placeBossTokenOnCanvas, computeSnappedPlacement } from "./token-placer.mjs";
import { BossSfxEngine, SFX_CUES } from "./sfx-engine.mjs";
import {
  TELEGRAPH_SHAPES,
  normalizeTelegraphOptions,
  playTelegraphEffect
} from "./telegraph-fx.mjs";

export {
  FX_CATALOG,
  getPresetById,
  getPresetsByCategory,
  placeBossTokenOnCanvas,
  computeSnappedPlacement,
  BossSfxEngine,
  SFX_CUES,
  TELEGRAPH_SHAPES,
  normalizeTelegraphOptions,
  playTelegraphEffect
};

export class BossFxEngine {
  constructor() {
    /** @type {Set<{ destroy: Function }>} */
    this._activeEffects = new Set();
    /** @type {{ destroy: Function, container?: object }|null} */
    this._activeTerrain = null;
    /** @type {Set<{ destroy: Function }>} */
    this._activeTelegraphs = new Set();
  }

  /**
   * Resolve coordinates, radius, and elevation from tokenId or explicit values.
   * @private
   */
  _resolveTarget({ tokenId, x, y, radius } = {}) {
    const canvasRef = globalThis.canvas;
    const token =
      (tokenId && canvasRef?.tokens?.get ? canvasRef.tokens.get(tokenId) : null) ??
      canvasRef?.tokens?.controlled?.[0] ??
      null;

    const resolvedX =
      typeof x === "number" && Number.isFinite(x)
        ? x
        : token?.center?.x ??
          (typeof token?.x === "number" ? token.x + (token.w ?? 0) / 2 : null) ??
          (canvasRef?.scene?.dimensions?.sceneWidth ?? 0) / 2;

    const resolvedY =
      typeof y === "number" && Number.isFinite(y)
        ? y
        : token?.center?.y ??
          (typeof token?.y === "number" ? token.y + (token.h ?? 0) / 2 : null) ??
          (canvasRef?.scene?.dimensions?.sceneHeight ?? 0) / 2;

    const gridSize = canvasRef?.grid?.size ?? 100;
    const tokenSpan = token ? Math.max(token.w ?? gridSize, token.h ?? gridSize) : gridSize;
    const resolvedRadius =
      typeof radius === "number" && Number.isFinite(radius) && radius > 0
        ? radius
        : Math.max(gridSize * 1.8, tokenSpan * 1.5);

    const tokenElevation = token?.document?.elevation ?? token?.elevation ?? 0;

    return {
      x: resolvedX,
      y: resolvedY,
      radius: resolvedRadius,
      gridSize,
      tokenSpan,
      elevation: tokenElevation
    };
  }

  /**
   * Resolve a preset by ID or category fallback.
   * @private
   */
  _resolvePreset(presetId, category, defaultCategory = "phases") {
    const byId = getPresetById(presetId);
    if (byId) return byId;
    const list = getPresetsByCategory(category || defaultCategory);
    if (list.length > 0) return list[0];
    return FX_CATALOG.phases[0];
  }

  /**
   * Play a transient shader FX (and optional .webm overlay) at token or canvas coordinates.
   * @param {object} [options]
   * @returns {{ stop: Function, finished: Promise<void> }}
   */
  playEffect({
    category,
    presetId,
    tokenId,
    x,
    y,
    radius,
    intensity = 1.0,
    webmPath = null,
    durationMs = 1800
  } = {}) {
    const target = this._resolveTarget({ tokenId, x, y, radius });
    const preset = this._resolvePreset(presetId, category, "phases");
    const safeIntensity = Number.isFinite(Number(intensity)) ? Number(intensity) : 1.0;
    const safeDuration = Number.isFinite(Number(durationMs)) && Number(durationMs) > 0
      ? Number(durationMs)
      : 1800;

    const handles = [];
    const registerHandle = (handle) => {
      if (!handle) return;
      handles.push(handle);
      this._activeEffects.add(handle);
      handle.finished?.finally?.(() => {
        this._activeEffects.delete(handle);
      });
    };

    const shaderHandle = playShaderEffect({
      preset,
      x: target.x,
      y: target.y,
      radius: target.radius,
      intensity: safeIntensity,
      durationMs: safeDuration,
      isPersistent: false
    });
    registerHandle(shaderHandle);

    let webmHandle = null;
    if (webmPath) {
      webmHandle = playWebmOverlay({
        webmPath,
        x: target.x,
        y: target.y,
        radius: target.radius,
        intensity: safeIntensity,
        durationMs: safeDuration
      });
      registerHandle(webmHandle);
    }

    const stop = () => {
      for (const h of handles) {
        this._activeEffects.delete(h);
        h.destroy?.();
      }
    };

    const finished = Promise.all(handles.map((h) => h.finished)).then(() => {});
    return { stop, finished };
  }

  /**
   * Set persistent spreading ground terrain below token elevation.
   * Replaces any previously active terrain effect cleanly.
   * @param {object} [options]
   * @returns {{ stop: Function }|null}
   */
  setTerrain({ presetId, tokenId, x, y, radius, intensity = 0.9 } = {}) {
    this.clearTerrain();

    const target = this._resolveTarget({ tokenId, x, y, radius });
    const preset = this._resolvePreset(presetId, "terrains", "terrains");
    const safeIntensity = Number.isFinite(Number(intensity)) ? Number(intensity) : 0.9;
    const hasExplicitRadius = typeof radius === "number" && Number.isFinite(radius) && radius > 0;
    const terrainRadius = hasExplicitRadius
      ? target.radius
      : Math.max(target.gridSize * 2.6, target.tokenSpan * 2.2);

    const handle = playShaderEffect({
      preset,
      x: target.x,
      y: target.y,
      radius: terrainRadius,
      intensity: safeIntensity,
      isPersistent: true,
      elevation: target.elevation
    });

    this._activeTerrain = handle;
    return {
      stop: () => this.clearTerrain()
    };
  }

  /**
   * Move the active persistent ground terrain container to updated coordinates.
   * @param {object} [options]
   * @returns {boolean}
   */
  moveTerrain({ x, y, tokenId } = {}) {
    const container = this._activeTerrain?.container;
    if (!container) return false;

    const hasExplicitX = typeof x === "number" && Number.isFinite(x);
    const hasExplicitY = typeof y === "number" && Number.isFinite(y);
    const target =
      hasExplicitX && hasExplicitY
        ? { x, y }
        : this._resolveTarget({ tokenId, x, y });

    container.x = target.x;
    container.y = target.y;
    return true;
  }

  /**
   * Clear any active persistent ground terrain FX.
   */
  clearTerrain() {
    if (!this._activeTerrain) return;
    const current = this._activeTerrain;
    this._activeTerrain = null;
    current.destroy?.();
  }

  /**
   * Play a telegraphed AoE ground danger zone ("circle" | "cone" | "line").
   * @param {object} [options]
   * @returns {{ stop: Function, finished: Promise<void> }}
   */
  playTelegraph(options = {}) {
    const target = this._resolveTarget({
      tokenId: options?.tokenId,
      x: options?.x,
      y: options?.y,
      radius: options?.radius
    });

    let direction = options?.direction;
    if (!Number.isFinite(Number(direction))) {
      const canvasRef = globalThis.canvas;
      const tok =
        (options?.tokenId && canvasRef?.tokens?.get ? canvasRef.tokens.get(options.tokenId) : null) ??
        canvasRef?.tokens?.controlled?.[0] ??
        null;
      direction = tok ? (tok.document?.rotation ?? tok.rotation ?? 0) + 90 : 0;
    } else {
      direction = Number(direction);
    }

    const handle = playTelegraphEffect({
      ...options,
      x: target.x,
      y: target.y,
      radius:
        typeof options?.radius === "number" && Number.isFinite(options.radius) && options.radius > 0
          ? options.radius
          : target.radius,
      elevation:
        typeof options?.elevation === "number" && Number.isFinite(options.elevation)
          ? options.elevation
          : target.elevation,
      direction
    });

    this._activeTelegraphs.add(handle);
    handle.finished?.finally?.(() => {
      this._activeTelegraphs.delete(handle);
    });

    return {
      stop: () => {
        this._activeTelegraphs.delete(handle);
        handle.destroy?.();
      },
      finished: handle.finished
    };
  }

  /**
   * Clear all active telegraphed AoE indicators.
   */
  clearTelegraphs() {
    for (const handle of Array.from(this._activeTelegraphs)) {
      this._activeTelegraphs.delete(handle);
      handle.destroy?.();
    }
  }

  /**
   * Trigger a decaying canvas screen shake ("none" | "subtle" | "medium" | "strong").
   * @param {"none"|"subtle"|"medium"|"strong"} level
   */
  triggerScreenShake(level) {
    return runScreenShake(level);
  }

  /**
   * Interactively prompt the GM to place the Boss token on the Foundry canvas.
   * @param {object} [options]
   * @returns {Promise<{ cancelled: boolean, x?: number, y?: number, centerX?: number, centerY?: number, rotation?: number }>}
   */
  promptTokenPlacement(options) {
    return placeBossTokenOnCanvas(options);
  }

  /**
   * Destroy all active transient effects, persistent terrain, and active screen shakes.
   */
  clearAll() {
    for (const handle of Array.from(this._activeEffects)) {
      this._activeEffects.delete(handle);
      handle.destroy?.();
    }
    this.clearTerrain();
    this.clearTelegraphs();
    stopScreenShake();
  }
}
