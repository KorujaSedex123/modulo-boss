/**
 * Optional .webm video texture overlay played via PIXI.Sprite.from on Foundry's
 * canvas at token coordinates, with clean resource destruction on completion/clear.
 */

function isPhotosensitive() {
  return Boolean(globalThis.canvas?.photosensitiveMode);
}

/**
 * Play an optional .webm overlay at canvas coordinates (x, y).
 * Safe no-op in Node or when PIXI / canvas / webmPath are unavailable.
 * @param {object} options
 * @returns {{ sprite: object|null, destroy: Function, finished: Promise<void> }}
 */
export function playWebmOverlay({
  webmPath,
  parentLayer = null,
  x = 0,
  y = 0,
  radius = 180,
  intensity = 1.0,
  durationMs = 3000,
  loop = false,
  onComplete = null
} = {}) {
  const PIXIRef = globalThis.PIXI;
  const layer = parentLayer ?? globalThis.canvas?.effects ?? globalThis.canvas?.stage ?? null;

  if (!webmPath || typeof webmPath !== "string" || !PIXIRef?.Sprite?.from || !layer) {
    if (typeof onComplete === "function") onComplete();
    return { sprite: null, destroy() {}, finished: Promise.resolve() };
  }

  let videoEl = null;
  let sprite = null;
  let timeoutId = null;
  let destroyed = false;
  let resolveFinished;
  const finished = new Promise((resolve) => {
    resolveFinished = resolve;
  });

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;

    if (timeoutId !== null) {
      globalThis.clearTimeout(timeoutId);
      timeoutId = null;
    }

    if (videoEl) {
      videoEl.removeEventListener("ended", onEnded);
      videoEl.removeEventListener("error", onError);
      videoEl.removeEventListener("loadedmetadata", onMetadata);
      try {
        videoEl.pause();
        videoEl.removeAttribute("src");
        videoEl.load();
      } catch {
        // Ignore media teardown errors
      }
      videoEl = null;
    }

    if (sprite) {
      try {
        if (sprite.parent) {
          sprite.parent.removeChild(sprite);
        }
        sprite.destroy({ texture: true, baseTexture: true });
      } catch {
        // Ignore PIXI teardown errors
      }
      sprite = null;
    }

    if (typeof onComplete === "function") {
      onComplete();
    }
    resolveFinished();
  };

  const onEnded = () => {
    if (!loop) destroy();
  };

  const onError = () => {
    destroy();
  };

  const applySizing = (vw, vh) => {
    if (!sprite || destroyed) return;
    const targetSpan = Math.max(48, radius * 2);
    if (vw > 0 && vh > 0) {
      const aspect = vw / vh;
      if (aspect >= 1) {
        sprite.width = targetSpan;
        sprite.height = targetSpan / aspect;
      } else {
        sprite.height = targetSpan;
        sprite.width = targetSpan * aspect;
      }
    } else {
      sprite.width = targetSpan;
      sprite.height = targetSpan;
    }
  };

  const onMetadata = () => {
    if (videoEl) {
      applySizing(videoEl.videoWidth, videoEl.videoHeight);
    }
  };

  try {
    if (typeof globalThis.document?.createElement === "function") {
      videoEl = globalThis.document.createElement("video");
      videoEl.src = webmPath;
      videoEl.muted = true;
      videoEl.playsInline = true;
      videoEl.autoplay = true;
      videoEl.loop = Boolean(loop);
      videoEl.crossOrigin = "anonymous";
      videoEl.preload = "auto";
      videoEl.addEventListener("ended", onEnded);
      videoEl.addEventListener("error", onError);
      videoEl.addEventListener("loadedmetadata", onMetadata);
      sprite = PIXIRef.Sprite.from(videoEl);
      videoEl.play?.().catch(() => {
        destroy();
      });
    } else {
      sprite = PIXIRef.Sprite.from(webmPath);
    }

    sprite.anchor?.set?.(0.5);
    sprite.x = x;
    sprite.y = y;
    sprite.zIndex = 950;
    sprite.eventMode = "none";

    const clampedIntensity = Math.max(0.1, Math.min(1, Number(intensity) || 1));
    sprite.alpha = isPhotosensitive() ? clampedIntensity * 0.45 : clampedIntensity;
    applySizing(videoEl?.videoWidth ?? 0, videoEl?.videoHeight ?? 0);

    layer.addChild(sprite);
    if (layer.sortableChildren) {
      layer.sortChildren?.();
    }

    if (!loop && durationMs > 0) {
      timeoutId = globalThis.setTimeout(destroy, Math.max(250, durationMs));
    }
  } catch {
    destroy();
  }

  return { sprite, destroy, finished };
}
