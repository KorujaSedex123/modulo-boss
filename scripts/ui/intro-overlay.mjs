/**
 * @fileoverview Fullscreen cinematic Boss Intro Overlay for Foundry VTT v14.
 * Pure ES module using native DOM only (no jQuery).
 */

import { t } from "../i18n.mjs";

const VALID_THEMES = new Set(["ember", "requiem", "prism", "nitrate"]);
const VALID_LAYOUTS = new Set(["centred", "art-left", "art-right", "full-bleed"]);

function resolveTheme(theme) {
  return VALID_THEMES.has(theme) ? theme : "ember";
}

function resolveLayout(layout) {
  return VALID_LAYOUTS.has(layout) ? layout : "centred";
}

function isPhotosensitive() {
  const g = globalThis;
  try {
    if (g.canvas?.photosensitiveMode) return true;
    if (g.document?.body?.classList?.contains("photosensitive")) return true;
    if (g.document?.body?.classList?.contains("reduce-motion")) return true;
    if (g.game?.settings?.get?.("core", "photosensitiveMode")) return true;
    if (g.game?.settings?.get?.("boss-encounter", "enablePhotosensitiveFallback")) return true;
    if (g.window?.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return true;
  } catch {
    // Safe fallback outside Foundry or before settings register
  }
  return false;
}

export class IntroOverlay {
  constructor() {
    this._root = null;
    this._timerId = null;
    this._fadeTimerId = null;
    this._rafId = null;
    this._keyHandler = null;
    this._completed = false;
    this._onComplete = null;
  }

  /**
   * Display the cinematic intro overlay.
   * @param {object} encounter
   * @param {object} [options]
   * @param {Function} [options.onComplete]
   * @param {boolean} [options.previewOnly=false]
   */
  show(encounter = {}, { onComplete = null, previewOnly = false } = {}) {
    if (typeof document === "undefined" || !document.body) return;

    this.hide();

    const look = encounter?.look ?? {};
    const narrative = encounter?.narrative ?? {};
    const timing = encounter?.timing ?? {};

    const theme = resolveTheme(look.theme ?? encounter?.theme);
    const layout = resolveLayout(look.layout ?? encounter?.layout);
    const artPath = look.artPath ?? encounter?.artPath ?? "";
    const backgroundPath = look.backgroundPath ?? encounter?.backgroundPath ?? "";
    const title = narrative.title || encounter?.title || encounter?.name || "Boss Encounter";
    const subtitle = narrative.subtitle || encounter?.subtitle || "";
    const introQuote = narrative.introQuote || encounter?.introQuote || "";
    const rawDuration = Number(timing.introDurationMs ?? encounter?.introDurationMs ?? 5500);
    const durationMs = Number.isFinite(rawDuration) && rawDuration > 0 ? Math.max(800, rawDuration) : 0;
    const photosensitive = isPhotosensitive();

    this._completed = false;
    this._onComplete = typeof onComplete === "function" ? onComplete : null;

    const root = document.createElement("div");
    root.id = "boss-encounter-intro-overlay";
    root.className = [
      "boss-encounter-overlay",
      "boss-encounter-themed",
      `boss-encounter-theme-${theme}`,
      `boss-encounter-layout-${layout}`,
      photosensitive ? "boss-encounter-photosensitive" : ""
    ].filter(Boolean).join(" ");
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", title);

    // Background image layer
    if (backgroundPath) {
      const bgWrap = document.createElement("div");
      bgWrap.className = "boss-encounter-intro-bg";
      const bgImg = document.createElement("img");
      bgImg.className = "boss-encounter-bg-img";
      bgImg.src = backgroundPath;
      bgImg.alt = "";
      bgImg.addEventListener("error", () => {
        bgWrap.remove();
      });
      bgWrap.appendChild(bgImg);
      root.appendChild(bgWrap);
    }

    // Vignette & film grain
    const vignette = document.createElement("div");
    vignette.className = "boss-encounter-intro-vignette";
    root.appendChild(vignette);

    const grain = document.createElement("div");
    grain.className = "boss-encounter-film-grain";
    root.appendChild(grain);

    // Ambient particles (omitted in photosensitive mode)
    if (!photosensitive) {
      const particles = document.createElement("div");
      particles.className = "boss-encounter-particles";
      for (let i = 0; i < 14; i += 1) {
        const p = document.createElement("span");
        p.className = "boss-encounter-particle";
        const size = 4 + ((i * 3) % 8);
        p.style.width = `${size}px`;
        p.style.height = `${size}px`;
        p.style.left = `${(i * 7.3 + 4) % 96}%`;
        p.style.setProperty("--be-p-dur", `${5.5 + (i % 5) * 1.1}s`);
        p.style.setProperty("--be-p-delay", `${(i * 0.42) % 3.5}s`);
        particles.appendChild(p);
      }
      root.appendChild(particles);
    }

    // Main stage
    const stage = document.createElement("div");
    stage.className = "boss-encounter-intro-stage";

    if (artPath) {
      const artWrap = document.createElement("div");
      artWrap.className = "boss-encounter-intro-art-wrap";
      const artImg = document.createElement("img");
      artImg.className = "boss-encounter-art-img";
      artImg.src = artPath;
      artImg.alt = title;
      artImg.addEventListener("error", () => {
        artWrap.remove();
      });
      artWrap.appendChild(artImg);
      stage.appendChild(artWrap);
    }

    const copy = document.createElement("div");
    copy.className = "boss-encounter-intro-copy";

    const eyebrow = document.createElement("div");
    eyebrow.className = "boss-encounter-intro-eyebrow";
    eyebrow.textContent = "Boss Encounter";
    copy.appendChild(eyebrow);

    const h1 = document.createElement("h1");
    h1.className = "boss-encounter-intro-title";
    h1.textContent = title;
    copy.appendChild(h1);

    const divider = document.createElement("div");
    divider.className = "boss-encounter-intro-divider";
    copy.appendChild(divider);

    if (subtitle) {
      const sub = document.createElement("p");
      sub.className = "boss-encounter-intro-subtitle";
      sub.textContent = subtitle;
      copy.appendChild(sub);
    }

    if (introQuote) {
      const quote = document.createElement("blockquote");
      quote.className = "boss-encounter-intro-quote";
      quote.textContent = introQuote;
      copy.appendChild(quote);
    }

    stage.appendChild(copy);
    root.appendChild(stage);

    if (previewOnly) {
      const badge = document.createElement("div");
      badge.className = "boss-encounter-preview-badge";
      badge.textContent = t("BOSS_ENCOUNTER.Overlays.Intro.PreviewBadge", "Preview Only");
      root.appendChild(badge);
    }

    // Actions (Skip / Close)
    const actions = document.createElement("div");
    actions.className = "boss-encounter-intro-actions";
    const skipBtn = document.createElement("button");
    skipBtn.type = "button";
    skipBtn.className = "boss-encounter-btn";
    skipBtn.textContent = previewOnly
      ? t("BOSS_ENCOUNTER.Overlays.Intro.ClosePreview", "Close Preview")
      : t("BOSS_ENCOUNTER.Overlays.Intro.Skip", "Skip Intro");
    skipBtn.addEventListener("click", () => this._finish(photosensitive));
    actions.appendChild(skipBtn);
    root.appendChild(actions);

    // Progress bar
    let progressFill = null;
    if (durationMs > 0) {
      const progressTrack = document.createElement("div");
      progressTrack.className = "boss-encounter-intro-progress";
      progressFill = document.createElement("div");
      progressFill.className = "boss-encounter-intro-progress-fill";
      progressTrack.appendChild(progressFill);
      root.appendChild(progressTrack);
    }

    document.body.appendChild(root);
    this._root = root;

    // Trigger fade-in on next frame
    const raf = globalThis.requestAnimationFrame ?? ((fn) => setTimeout(fn, 16));
    raf(() => {
      if (this._root === root) {
        root.classList.add("is-visible");
      }
    });

    // Escape key shortcut
    this._keyHandler = (ev) => {
      if (ev.key === "Escape") {
        this._finish(photosensitive);
      }
    };
    globalThis.window?.addEventListener?.("keydown", this._keyHandler);

    // Auto-complete timer + smooth progress bar
    if (durationMs > 0) {
      const start = Date.now();
      const tickProgress = () => {
        if (this._root !== root || !progressFill) return;
        const elapsed = Date.now() - start;
        const pct = Math.min(100, (elapsed / durationMs) * 100);
        progressFill.style.width = `${pct}%`;
        if (elapsed < durationMs) {
          this._rafId = (globalThis.requestAnimationFrame ?? ((fn) => setTimeout(fn, 50)))(tickProgress);
        }
      };
      this._rafId = (globalThis.requestAnimationFrame ?? ((fn) => setTimeout(fn, 50)))(tickProgress);

      this._timerId = setTimeout(() => {
        this._finish(photosensitive);
      }, durationMs);
    }
  }

  _finish(photosensitive = false) {
    if (this._completed) return;
    this._completed = true;
    const cb = this._onComplete;
    this._onComplete = null;
    this._clearTimers();

    if (!this._root) {
      cb?.();
      return;
    }

    const root = this._root;
    root.classList.add("is-closing");
    const fadeDelay = photosensitive ? 80 : 380;
    this._fadeTimerId = setTimeout(() => {
      if (this._root === root) {
        this._teardownDom();
      }
      cb?.();
    }, fadeDelay);
  }

  _clearTimers() {
    if (this._timerId !== null) {
      clearTimeout(this._timerId);
      this._timerId = null;
    }
    if (this._fadeTimerId !== null) {
      clearTimeout(this._fadeTimerId);
      this._fadeTimerId = null;
    }
    if (this._rafId !== null) {
      if (typeof globalThis.cancelAnimationFrame === "function") {
        globalThis.cancelAnimationFrame(this._rafId);
      } else {
        clearTimeout(this._rafId);
      }
      this._rafId = null;
    }
    if (this._keyHandler) {
      globalThis.window?.removeEventListener?.("keydown", this._keyHandler);
      this._keyHandler = null;
    }
  }

  _teardownDom() {
    if (this._root) {
      this._root.remove();
      this._root = null;
    }
  }

  /**
   * Immediately remove the intro overlay and cancel all timers/callbacks.
   */
  hide() {
    this._completed = true;
    this._onComplete = null;
    this._clearTimers();
    this._teardownDom();
  }
}
