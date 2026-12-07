/**
 * @fileoverview Shared Top-Center Boss HP Bar HUD with phase markers, delayed damage trail,
 * temp HP shield overlay, floating damage/heal delta chips, mythic indicator, and phase announcement banner.
 * Pure ES module using native DOM only (no jQuery).
 */

import { t } from "../i18n.mjs";

const VALID_THEMES = new Set(["ember", "requiem", "prism", "nitrate"]);

function resolveTheme(theme) {
  return VALID_THEMES.has(theme) ? theme : "ember";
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

function clampPct(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

export class BossBarOverlay {
  constructor() {
    this._root = null;
    this._state = {};
    this._lastPct = 100;
    this._lastHpValue = null;
    this._bannerTimer = null;
    this._deltaTimers = new Set();
    this._elements = {};
  }

  /**
   * Show the shared boss bar HUD.
   * @param {object} barState
   */
  show(barState = {}) {
    if (typeof document === "undefined" || !document.body) return;
    if (barState?.visible === false || barState?.showBar === false) {
      this.hide();
      return;
    }

    if (!this._root) {
      this._buildDom();
    }
    this.update(barState);
  }

  /**
   * Update boss bar HP, temp HP shield, delta chips, phase markers, mythic status, and theme.
   * @param {object} barState
   */
  update(barState = {}) {
    if (barState?.visible === false || barState?.showBar === false) {
      this.hide();
      return;
    }
    if (!this._root) {
      this._buildDom();
    }
    if (!this._root) return;

    this._state = { ...this._state, ...barState };
    const s = this._state;
    const photosensitive = isPhotosensitive();

    const theme = resolveTheme(s.theme);
    for (const themeName of VALID_THEMES) {
      this._root.classList.remove(`boss-encounter-theme-${themeName}`);
    }
    this._root.classList.add(`boss-encounter-theme-${theme}`);
    this._root.classList.toggle("boss-encounter-photosensitive", photosensitive);

    const hpObj = typeof s.hp === "object" && s.hp !== null ? s.hp : null;
    const hpValue = Number(hpObj?.value ?? s.hpValue ?? s.value ?? (typeof s.hp === "number" ? s.hp : 0));
    const hpMax = Number(hpObj?.max ?? s.hpMax ?? s.max ?? s.maxHp ?? 0);
    const tempHp = Math.max(0, Number(hpObj?.temp ?? s.tempHp ?? 0) || 0);
    const rawPct = hpObj?.percent ?? s.hpPercent ?? s.percent ?? (hpMax > 0 ? (hpValue / hpMax) * 100 : 100);
    const pct = clampPct(rawPct);

    const bossName = s.name ?? s.bossName ?? s.title ?? "Boss";
    const phaseText = s.subtitle ?? s.phaseSubtitle ?? s.phaseName ?? "";
    const isMythic = Boolean(s.mythic ?? s.isMythic);
    const showPercentage = s.showPercentage !== false;
    const showExactHp = Boolean(s.showExactHp ?? s.showExactHpToPlayers) && Number.isFinite(hpMax) && hpMax > 0;
    const imgSrc = s.img ?? s.portrait ?? s.artPath ?? s.tokenImg ?? "";

    const el = this._elements;
    el.shell.classList.toggle("is-mythic", isMythic);
    el.shell.classList.toggle("is-critical", pct > 0 && pct <= 25);
    el.name.textContent = bossName;
    el.phase.textContent = phaseText;
    el.phase.style.display = phaseText ? "inline" : "none";
    el.mythicBadge.style.display = isMythic ? "inline-flex" : "none";
    el.mythicBadge.textContent = s.mythicLabel || t("BOSS_ENCOUNTER.Overlays.BossBar.MythicTag", "Mythic");

    if (imgSrc) {
      if (el.portrait.getAttribute("src") !== imgSrc) {
        el.portrait.src = imgSrc;
      }
      el.portraitWrap.style.display = "block";
    } else {
      el.portraitWrap.style.display = "none";
    }

    el.pctReadout.style.display = showPercentage ? "inline" : "none";
    el.pctReadout.textContent = `${Math.round(pct)}%`;

    if (showExactHp) {
      el.exactReadout.style.display = "inline";
      el.exactReadout.textContent = `${Math.max(0, Math.round(hpValue))} / ${Math.round(hpMax)}`;
    } else {
      el.exactReadout.style.display = "none";
    }

    // Temp HP / Shield overlay & badge
    if (tempHp > 0 && Number.isFinite(hpMax) && hpMax > 0) {
      const tempPct = Math.min(100, (tempHp / hpMax) * 100);
      el.hpTemp.style.display = "block";
      el.hpTemp.style.width = `${tempPct}%`;
      el.tempBadge.style.display = "inline-flex";
      el.tempBadge.textContent = `+${Math.round(tempHp)}`;
      el.tempBadge.title = t("BOSS_ENCOUNTER.Overlays.BossBar.TempHpLabel", "Shield / Temp HP");
    } else {
      el.hpTemp.style.display = "none";
      el.hpTemp.style.width = "0%";
      el.tempBadge.style.display = "none";
    }

    // Floating Damage / Heal Delta Chip (skip initial show when _lastHpValue is null)
    if (Number.isFinite(hpValue)) {
      if (this._lastHpValue !== null) {
        const delta = Math.round(hpValue - this._lastHpValue);
        if (delta !== 0) {
          this._spawnDeltaChip(delta, photosensitive);
        }
      }
      this._lastHpValue = hpValue;
    }

    // Delayed damage trail: if HP increased, snap trail to new pct; if decreased, trail animates via CSS delay
    if (pct > this._lastPct) {
      el.hpTrail.style.transition = "none";
      el.hpTrail.style.width = `${pct}%`;
      void el.hpTrail.offsetWidth;
      el.hpTrail.style.transition = "";
    } else {
      el.hpTrail.style.width = `${pct}%`;
    }
    el.hpFill.style.width = `${pct}%`;
    el.hpFill.classList.toggle("is-shimmer", !photosensitive && pct > 0);
    this._lastPct = pct;

    // Phase threshold markers
    this._renderPhaseMarkers(Array.isArray(s.phases) ? s.phases : [], pct);
    this._renderLegendaryPips(s.legendary ?? null);
  }

  _spawnDeltaChip(delta, photosensitive) {
    const { deltaAnchor } = this._elements;
    if (!deltaAnchor) return;

    const chip = document.createElement("span");
    chip.className = `boss-encounter-hp-delta ${delta < 0 ? "is-damage" : "is-heal"}`;
    chip.textContent = delta > 0 ? `+${delta}` : String(delta);
    deltaAnchor.appendChild(chip);

    const ttlMs = photosensitive ? 650 : 1150;
    const timerId = setTimeout(() => {
      this._deltaTimers.delete(timerId);
      chip.remove();
    }, ttlMs);
    this._deltaTimers.add(timerId);
  }

  /**
   * Display a dramatic phase announcement banner above the boss bar.
   * @param {object} phaseData
   */
  announcePhase(phaseData = {}) {
    if (typeof document === "undefined" || !document.body) return;
    if (!this._root) {
      this._buildDom();
    }
    const { banner, bannerTitle, bannerSub } = this._elements;
    if (!banner) return;

    if (phaseData.theme) {
      const theme = resolveTheme(phaseData.theme);
      for (const themeName of VALID_THEMES) {
        this._root.classList.remove(`boss-encounter-theme-${themeName}`);
      }
      this._root.classList.add(`boss-encounter-theme-${theme}`);
    }

    const title = phaseData.name || phaseData.title || (
      phaseData.isMythic
        ? t("BOSS_ENCOUNTER.Overlays.BossBar.MythicAwakening", "Mythic Awakening")
        : t("BOSS_ENCOUNTER.Overlays.BossBar.PhaseAnnouncement", "New Phase")
    );
    const sub = phaseData.announcement || phaseData.subtitle || "";

    bannerTitle.textContent = title;
    bannerSub.textContent = sub;
    bannerSub.style.display = sub ? "block" : "none";

    banner.classList.add("is-visible");

    if (this._bannerTimer !== null) {
      clearTimeout(this._bannerTimer);
    }
    const durationMs = Number(phaseData.durationMs ?? 4200);
    const ms = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 4200;
    this._bannerTimer = setTimeout(() => {
      banner.classList.remove("is-visible");
      this._bannerTimer = null;
    }, ms);
  }

  /**
   * Hide and remove the boss bar and any active phase announcement / delta timers.
   */
  hide() {
    if (this._bannerTimer !== null) {
      clearTimeout(this._bannerTimer);
      this._bannerTimer = null;
    }
    for (const timerId of this._deltaTimers) {
      clearTimeout(timerId);
    }
    this._deltaTimers.clear();

    if (this._root) {
      this._root.remove();
      this._root = null;
    }
    this._elements = {};
    this._lastPct = 100;
    this._lastHpValue = null;
  }

  _buildDom() {
    if (typeof document === "undefined" || !document.body) return;
    const photosensitive = isPhotosensitive();

    const root = document.createElement("div");
    root.id = "boss-encounter-boss-bar";
    root.className = [
      "boss-encounter-overlay",
      "boss-encounter-themed",
      "boss-encounter-theme-ember",
      photosensitive ? "boss-encounter-photosensitive" : ""
    ].filter(Boolean).join(" ");
    root.setAttribute("role", "status");
    root.setAttribute("aria-live", "polite");

    // Phase banner above bar
    const banner = document.createElement("div");
    banner.className = "boss-encounter-phase-banner";
    const bannerTitle = document.createElement("div");
    bannerTitle.className = "boss-encounter-phase-banner-title";
    const bannerSub = document.createElement("div");
    bannerSub.className = "boss-encounter-phase-banner-sub";
    banner.append(bannerTitle, bannerSub);

    // Main bar shell
    const shell = document.createElement("div");
    shell.className = "boss-encounter-bar-shell";

    const portraitWrap = document.createElement("div");
    portraitWrap.className = "boss-encounter-bar-portrait-wrap";
    const portrait = document.createElement("img");
    portrait.className = "boss-encounter-bar-portrait";
    portrait.alt = "Boss Portrait";
    portrait.addEventListener("error", () => {
      portraitWrap.style.display = "none";
    });
    portraitWrap.appendChild(portrait);

    const main = document.createElement("div");
    main.className = "boss-encounter-bar-main";

    const topRow = document.createElement("div");
    topRow.className = "boss-encounter-bar-top";

    const titles = document.createElement("div");
    titles.className = "boss-encounter-bar-titles";
    const nameEl = document.createElement("span");
    nameEl.className = "boss-encounter-bar-name";
    const phaseEl = document.createElement("span");
    phaseEl.className = "boss-encounter-bar-phase";
    const mythicBadge = document.createElement("span");
    mythicBadge.className = "boss-encounter-mythic-badge";
    mythicBadge.textContent = "Mythic";
    mythicBadge.style.display = "none";
    titles.append(nameEl, phaseEl, mythicBadge);

    const readouts = document.createElement("div");
    readouts.className = "boss-encounter-bar-readouts";
    const deltaAnchor = document.createElement("span");
    deltaAnchor.className = "boss-encounter-delta-anchor";
    const tempBadge = document.createElement("span");
    tempBadge.className = "boss-encounter-temp-badge";
    tempBadge.style.display = "none";
    const exactReadout = document.createElement("span");
    exactReadout.className = "boss-encounter-bar-exact";
    const pctReadout = document.createElement("span");
    pctReadout.className = "boss-encounter-bar-pct";
    readouts.append(deltaAnchor, tempBadge, exactReadout, pctReadout);

    topRow.append(titles, readouts);

    const hpTrack = document.createElement("div");
    hpTrack.className = "boss-encounter-hp-track";
    const hpTrail = document.createElement("div");
    hpTrail.className = "boss-encounter-hp-trail";
    const hpFill = document.createElement("div");
    hpFill.className = "boss-encounter-hp-fill";
    const hpTemp = document.createElement("div");
    hpTemp.className = "boss-encounter-hp-temp";
    hpTemp.style.display = "none";
    const hpSegments = document.createElement("div");
    hpSegments.className = "boss-encounter-hp-segments";
    const markersLayer = document.createElement("div");
    markersLayer.className = "boss-encounter-phase-markers";

    const legendaryRow = document.createElement("div");
    legendaryRow.className = "boss-encounter-legendary-row";
    legendaryRow.style.display = "none";

    hpTrack.append(hpTrail, hpFill, hpTemp, hpSegments, markersLayer);
    main.append(topRow, hpTrack, legendaryRow);
    shell.append(portraitWrap, main);
    root.append(banner, shell);

    document.body.appendChild(root);
    this._root = root;
    this._elements = {
      banner,
      bannerTitle,
      bannerSub,
      shell,
      portraitWrap,
      portrait,
      name: nameEl,
      phase: phaseEl,
      mythicBadge,
      deltaAnchor,
      tempBadge,
      exactReadout,
      pctReadout,
      hpTrail,
      hpFill,
      hpTemp,
      markersLayer,
      legendaryRow
    };
  }

  _renderLegendaryPips(legendary) {
    const { legendaryRow } = this._elements;
    if (!legendaryRow) return;
    legendaryRow.replaceChildren();

    if (!legendary?.enabled || legendary?.showOnBossBar === false) {
      legendaryRow.style.display = "none";
      return;
    }

    const actMax = Math.max(0, Number(legendary.actions?.max ?? 0));
    const actVal = Math.max(0, Math.min(actMax, Number(legendary.actions?.value ?? 0)));
    const resMax = Math.max(0, Number(legendary.resistances?.max ?? 0));
    const resVal = Math.max(0, Math.min(resMax, Number(legendary.resistances?.value ?? 0)));

    if (actMax === 0 && resMax === 0) {
      legendaryRow.style.display = "none";
      return;
    }

    legendaryRow.style.display = "flex";

    if (actMax > 0) {
      const actGroup = document.createElement("div");
      actGroup.className = "boss-encounter-leg-group";
      const label = document.createElement("span");
      label.className = "boss-encounter-leg-label";
      label.textContent = t("BOSS_ENCOUNTER.Overlays.BossBar.LegendaryActions", "LA");
      actGroup.appendChild(label);
      for (let i = 1; i <= actMax; i += 1) {
        const pip = document.createElement("span");
        pip.className = `boss-encounter-leg-pip is-action${i <= actVal ? " is-available" : ""}`;
        pip.textContent = i <= actVal ? "◆" : "◇";
        actGroup.appendChild(pip);
      }
      legendaryRow.appendChild(actGroup);
    }

    if (resMax > 0) {
      const resGroup = document.createElement("div");
      resGroup.className = "boss-encounter-leg-group";
      const label = document.createElement("span");
      label.className = "boss-encounter-leg-label";
      label.textContent = t("BOSS_ENCOUNTER.Overlays.BossBar.LegendaryResistances", "LR");
      resGroup.appendChild(label);
      for (let i = 1; i <= resMax; i += 1) {
        const pip = document.createElement("span");
        pip.className = `boss-encounter-leg-pip is-resistance${i <= resVal ? " is-available" : ""}`;
        pip.textContent = "🛡";
        resGroup.appendChild(pip);
      }
      legendaryRow.appendChild(resGroup);
    }
  }

  _renderPhaseMarkers(phases, currentPct) {
    const { markersLayer } = this._elements;
    if (!markersLayer) return;
    markersLayer.replaceChildren();

    for (const phase of phases) {
      const pct = Number(phase?.hpPercent);
      if (!Number.isFinite(pct) || pct <= 0 || pct >= 100) continue;
      const marker = document.createElement("div");
      marker.className = "boss-encounter-phase-marker";
      if (phase.triggered) marker.classList.add("is-triggered");
      if (currentPct <= pct) marker.classList.add("is-crossed");
      marker.style.left = `${clampPct(pct)}%`;
      marker.title = phase.name
        ? `${phase.name} (${Math.round(pct)}%)`
        : `${Math.round(pct)}%`;
      markersLayer.appendChild(marker);
    }
  }
}
