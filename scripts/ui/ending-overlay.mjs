/**
 * @fileoverview Cinematic Victory / Defeat / Mythic transition banner overlay.
 * Pure ES module using native DOM only (no jQuery).
 */

import { t } from "../i18n.mjs";

const VALID_THEMES = new Set(["ember", "requiem", "prism", "nitrate"]);

const OUTCOME_DEFAULTS = {
  victory: {
    kicker: "Victory",
    title: "The Foe Is Vanquished",
    subtitle: "The battle is won."
  },
  defeat: {
    kicker: "Defeat",
    title: "Darkness Prevails",
    subtitle: "The party has fallen."
  },
  mythic: {
    kicker: "Mythic Awakening",
    title: "A True Form Emerges",
    subtitle: "The encounter enters its mythic phase."
  }
};

function resolveTheme(theme) {
  return VALID_THEMES.has(theme) ? theme : "ember";
}

function resolveOutcome(outcome) {
  const norm = String(outcome ?? "victory").toLowerCase();
  if (norm === "defeat" || norm === "mythic" || norm === "victory") return norm;
  return "victory";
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
    // Ignore outside Foundry
  }
  return false;
}

export class EndingOverlay {
  constructor() {
    this._root = null;
    this._timerId = null;
    this._fadeTimerId = null;
    this._keyHandler = null;
  }

  /**
   * Show the Victory / Defeat / Mythic transition banner.
   * @param {object} [options]
   * @param {string} [options.outcome="victory"]
   * @param {string} [options.title]
   * @param {string} [options.subtitle]
   * @param {string} [options.theme="ember"]
   * @param {number} [options.durationMs=5200]
   */
  show({ outcome = "victory", title, subtitle, theme = "ember", durationMs = 5200 } = {}) {
    if (typeof document === "undefined" || !document.body) return;

    this.hide();

    const kind = resolveOutcome(outcome);
    const defaults = OUTCOME_DEFAULTS[kind];
    const resolvedTheme = resolveTheme(theme);
    const photosensitive = isPhotosensitive();

    const finalTitle = title || defaults.title;
    const finalSubtitle = subtitle !== undefined ? subtitle : defaults.subtitle;

    const root = document.createElement("div");
    root.id = "boss-encounter-ending-overlay";
    root.className = [
      "boss-encounter-overlay",
      "boss-encounter-themed",
      `boss-encounter-theme-${resolvedTheme}`,
      `is-${kind}`,
      photosensitive ? "boss-encounter-photosensitive" : ""
    ].filter(Boolean).join(" ");
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", finalTitle);

    const banner = document.createElement("div");
    banner.className = "boss-encounter-ending-banner";

    const kickerMap = {
      victory: t("BOSS_ENCOUNTER.Overlays.Ending.VictoryKicker", defaults.kicker),
      defeat: t("BOSS_ENCOUNTER.Overlays.Ending.DefeatKicker", defaults.kicker),
      mythic: t("BOSS_ENCOUNTER.Overlays.Ending.MythicKicker", defaults.kicker)
    };
    const kicker = document.createElement("div");
    kicker.className = "boss-encounter-ending-kicker";
    kicker.textContent = kickerMap[kind] || defaults.kicker;

    const titleEl = document.createElement("h2");
    titleEl.className = "boss-encounter-ending-title";
    titleEl.textContent = finalTitle;

    banner.append(kicker, titleEl);

    if (finalSubtitle) {
      const subEl = document.createElement("p");
      subEl.className = "boss-encounter-ending-sub";
      subEl.textContent = finalSubtitle;
      banner.appendChild(subEl);
    }

    const hint = document.createElement("div");
    hint.className = "boss-encounter-ending-hint";
    hint.textContent = t("BOSS_ENCOUNTER.Overlays.Ending.DismissHint", "Click or press Esc to dismiss");
    banner.appendChild(hint);

    root.appendChild(banner);
    root.addEventListener("click", () => this._dismissAnimated(photosensitive));

    document.body.appendChild(root);
    this._root = root;

    const raf = globalThis.requestAnimationFrame ?? ((fn) => setTimeout(fn, 16));
    raf(() => {
      if (this._root === root) {
        root.classList.add("is-visible");
      }
    });

    this._keyHandler = (ev) => {
      if (ev.key === "Escape") {
        this._dismissAnimated(photosensitive);
      }
    };
    globalThis.window?.addEventListener?.("keydown", this._keyHandler);

    const ms = Number(durationMs);
    if (Number.isFinite(ms) && ms > 0) {
      this._timerId = setTimeout(() => {
        this._dismissAnimated(photosensitive);
      }, ms);
    }
  }

  _dismissAnimated(photosensitive = false) {
    if (!this._root) return;
    const root = this._root;
    this._clearTimers();
    root.classList.remove("is-visible");
    const delay = photosensitive ? 60 : 380;
    this._fadeTimerId = setTimeout(() => {
      if (this._root === root) {
        root.remove();
        this._root = null;
      }
      this._fadeTimerId = null;
    }, delay);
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
    if (this._keyHandler) {
      globalThis.window?.removeEventListener?.("keydown", this._keyHandler);
      this._keyHandler = null;
    }
  }

  /**
   * Immediately remove the ending banner and clean up timers.
   */
  hide() {
    this._clearTimers();
    if (this._root) {
      this._root.remove();
      this._root = null;
    }
  }
}
