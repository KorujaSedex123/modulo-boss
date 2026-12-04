/**
 * Smooth decaying screen-shake utility for Boss Encounter.
 * Guarded for Node tests and automatically disabled when
 * level === "none" or canvas?.photosensitiveMode is true.
 */

const SHAKE_CONFIGS = Object.freeze({
  none: null,
  subtle: { amplitude: 4, durationMs: 280, frequency: 26 },
  medium: { amplitude: 10, durationMs: 450, frequency: 32 },
  strong: { amplitude: 18, durationMs: 650, frequency: 38 }
});

let activeShakeState = null;

function resolveShakeTarget() {
  if (typeof globalThis.document === "undefined") return null;
  return (
    globalThis.document.getElementById?.("board") ??
    globalThis.canvas?.app?.view ??
    globalThis.canvas?.app?.canvas ??
    globalThis.document.body ??
    null
  );
}

/**
 * Stop any in-progress screen shake and restore the target's transform.
 */
export function stopScreenShake() {
  if (!activeShakeState) return;
  const { rafId, target, originalTransform } = activeShakeState;
  activeShakeState = null;
  if (rafId !== null && typeof globalThis.cancelAnimationFrame === "function") {
    globalThis.cancelAnimationFrame(rafId);
  }
  if (target?.style) {
    target.style.transform = originalTransform;
  }
}

/**
 * Trigger a decaying screen shake for "none" | "subtle" | "medium" | "strong".
 * Completely disabled when level === "none" or canvas?.photosensitiveMode is true.
 * @param {"none"|"subtle"|"medium"|"strong"} level
 */
export function triggerScreenShake(level) {
  if (globalThis.canvas?.photosensitiveMode === true) {
    stopScreenShake();
    return false;
  }

  const normalized = typeof level === "string" ? level.toLowerCase() : "none";
  const cfg = SHAKE_CONFIGS[normalized];
  if (!cfg) {
    if (normalized === "none") stopScreenShake();
    return false;
  }

  const target = resolveShakeTarget();
  if (!target?.style || typeof globalThis.requestAnimationFrame !== "function") {
    return false;
  }

  stopScreenShake();

  const originalTransform = target.style.transform || "";
  const startTime =
    typeof performance !== "undefined" && typeof performance.now === "function"
      ? performance.now()
      : Date.now();

  const state = {
    rafId: null,
    target,
    originalTransform
  };
  activeShakeState = state;

  const step = (now) => {
    if (activeShakeState !== state) return;
    if (globalThis.canvas?.photosensitiveMode === true) {
      stopScreenShake();
      return;
    }

    const elapsed = Math.max(0, (now || Date.now()) - startTime);
    const t = Math.min(1, elapsed / cfg.durationMs);
    if (t >= 1) {
      stopScreenShake();
      return;
    }

    const decay = Math.exp(-3.6 * t);
    const angle = (elapsed / 1000) * cfg.frequency * Math.PI * 2;
    const dx = Math.cos(angle) * cfg.amplitude * decay;
    const dy = Math.sin(angle * 1.37) * cfg.amplitude * 0.78 * decay;
    const prefix = originalTransform ? `${originalTransform} ` : "";
    target.style.transform = `${prefix}translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;

    state.rafId = globalThis.requestAnimationFrame(step);
  };

  state.rafId = globalThis.requestAnimationFrame(step);
  return true;
}
