/**
 * @fileoverview Floating draggable / bottom-left docked GM Control Panel overlay.
 * Pure ES module using native DOM only (no jQuery).
 */

import { t, tf } from "../i18n.mjs";

const VALID_THEMES = new Set(["ember", "requiem", "prism", "nitrate"]);
const GM_PANEL_POS_KEY = "boss-encounter.gmPanelPos";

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
    // Safe fallback outside Foundry
  }
  return false;
}

function clampPct(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

export class GmPanelOverlay {
  constructor() {
    this._root = null;
    this._state = {};
    this._callbacks = {};
    this._elements = {};
    this._dragState = null;
    this._onPointerMove = null;
    this._onPointerUp = null;
    this._telegraphShape = "circle";
    this._stopConfirmTimer = null;
    this._stopArmed = false;
  }

  /**
   * Show the GM control panel overlay.
   * @param {object} panelState
   * @param {object} [callbacks]
   */
  show(panelState = {}, callbacks = {}) {
    if (typeof document === "undefined" || !document.body) return;

    this._callbacks = callbacks ?? {};
    if (!this._root) {
      this._buildDom();
    }
    this._restoreSavedPosition();
    this.update(panelState);
  }

  /**
   * Update GM panel state in-place without interrupting drag or custom delta input.
   * @param {object} panelState
   */
  update(panelState = {}) {
    if (!this._root) {
      this._buildDom();
    }
    if (!this._root) return;

    this._state = { ...this._state, ...panelState };
    const s = this._state;

    const theme = resolveTheme(s.theme);
    for (const themeName of VALID_THEMES) {
      this._root.classList.remove(`boss-encounter-theme-${themeName}`);
    }
    this._root.classList.add(`boss-encounter-theme-${theme}`);

    const el = this._elements;
    const bossName = s.bossName ?? s.name ?? "Boss Encounter";
    const activePhase = typeof s.activePhase === "object" && s.activePhase !== null
      ? (s.activePhase.name ?? "")
      : (s.phaseName ?? s.activePhase ?? "");
    const isMythic = Boolean(s.isMythic ?? s.mythicActive);
    const defaultPhaseLabel = t("BOSS_ENCOUNTER.Overlays.GmPanel.PhaseDefault", "Phase 1");
    const mythicActiveLabel = t("BOSS_ENCOUNTER.Overlays.GmPanel.MythicActive", "Mythic Active");

    el.bossTitle.textContent = bossName;
    el.phaseStatus.textContent = isMythic
      ? (activePhase ? `${mythicActiveLabel} — ${activePhase}` : mythicActiveLabel)
      : (activePhase || defaultPhaseLabel);

    // HP readout & mini bar
    const hpObj = typeof s.hp === "object" && s.hp !== null ? s.hp : null;
    const hpValue = Number(hpObj?.value ?? s.hpValue ?? s.value ?? (typeof s.hp === "number" ? s.hp : 0));
    const hpMax = Number(hpObj?.max ?? s.hpMax ?? s.max ?? s.maxHp ?? 0);
    const pct = clampPct(hpObj?.percent ?? s.hpPercent ?? s.percent ?? (hpMax > 0 ? (hpValue / hpMax) * 100 : 100));

    el.hpFill.style.width = `${pct}%`;
    el.hpText.textContent = hpMax > 0
      ? `${Math.max(0, Math.round(hpValue))} / ${Math.round(hpMax)} (${Math.round(pct)}%)`
      : `${Math.round(pct)}%`;
    if (el.miniHpChip) {
      el.miniHpChip.textContent = `${Math.round(pct)}%`;
    }

    // Next Phase
    const next = s.nextPhase ?? null;
    if (next && (next.name || next.hpPercent !== undefined)) {
      const nextName = next.name || t("BOSS_ENCOUNTER.Overlays.GmPanel.NextPhase", "Next Phase");
      const nextPct = next.hpPercent !== undefined ? ` @ ${Math.round(Number(next.hpPercent))}%` : "";
      el.nextPhaseInfo.textContent = `${nextName}${nextPct}`;
      el.triggerPhaseBtn.disabled = false;
    } else {
      el.nextPhaseInfo.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.NoRemainingPhases", "No remaining phases");
      el.triggerPhaseBtn.disabled = false;
    }

    // Mythic button state
    if (isMythic) {
      el.mythicBtn.textContent = mythicActiveLabel;
      el.mythicBtn.disabled = true;
    } else {
      el.mythicBtn.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.MythicNow", "Mythic State Now");
      el.mythicBtn.disabled = s.canTriggerMythic === false;
    }

    // Legendary & Lair controls
    this._renderLegendary(s.legendary ?? null);

    // Reinforcements
    this._renderReinforcements(Array.isArray(s.reinforcements) ? s.reinforcements : []);
  }

  /**
   * Remove GM panel DOM and clean up drag listeners and timers.
   */
  hide() {
    this._disarmStopConfirm();
    this._teardownDragListeners();
    if (this._root) {
      this._root.remove();
      this._root = null;
    }
    this._elements = {};
    this._callbacks = {};
    this._dragState = null;
  }

  _buildDom() {
    if (typeof document === "undefined" || !document.body) return;
    const photosensitive = isPhotosensitive();

    const root = document.createElement("aside");
    root.id = "boss-encounter-gm-panel";
    root.className = [
      "boss-encounter-overlay",
      "boss-encounter-themed",
      "boss-encounter-theme-ember",
      "boss-encounter-panel-glow",
      photosensitive ? "boss-encounter-photosensitive" : ""
    ].filter(Boolean).join(" ");
    root.setAttribute("aria-label", t("BOSS_ENCOUNTER.Overlays.GmPanel.Title", "Boss Encounter GM Controls"));

    // Draggable header
    const header = document.createElement("div");
    header.className = "boss-encounter-gm-header";

    const heading = document.createElement("div");
    heading.className = "boss-encounter-gm-heading";
    const kicker = document.createElement("div");
    kicker.className = "boss-encounter-gm-kicker";
    kicker.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.Title", "GM Battle Director");
    const bossTitle = document.createElement("div");
    bossTitle.className = "boss-encounter-gm-boss";
    bossTitle.textContent = "Boss Encounter";
    heading.append(kicker, bossTitle);

    const headerBtns = document.createElement("div");
    headerBtns.className = "boss-encounter-gm-header-btns";

    const miniHpChip = document.createElement("span");
    miniHpChip.className = "boss-encounter-gm-mini-hp";
    miniHpChip.textContent = "100%";

    const resetPosBtn = document.createElement("button");
    resetPosBtn.type = "button";
    resetPosBtn.className = "boss-encounter-icon-btn";
    resetPosBtn.title = t("BOSS_ENCOUNTER.Overlays.GmPanel.ResetPosition", "Reset panel position");
    resetPosBtn.setAttribute("aria-label", resetPosBtn.title);
    resetPosBtn.textContent = "⌖";
    resetPosBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      this._resetPosition();
    });

    const collapseBtn = document.createElement("button");
    collapseBtn.type = "button";
    collapseBtn.className = "boss-encounter-icon-btn";
    collapseBtn.title = t("BOSS_ENCOUNTER.Overlays.GmPanel.Minimize", "Minimize panel");
    collapseBtn.setAttribute("aria-label", collapseBtn.title);
    collapseBtn.textContent = "▾";
    collapseBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const collapsed = root.classList.toggle("is-collapsed");
      collapseBtn.textContent = collapsed ? "▴" : "▾";
      const nextLabel = collapsed
        ? t("BOSS_ENCOUNTER.Overlays.GmPanel.Expand", "Expand panel")
        : t("BOSS_ENCOUNTER.Overlays.GmPanel.Minimize", "Minimize panel");
      collapseBtn.title = nextLabel;
      collapseBtn.setAttribute("aria-label", nextLabel);
    });

    headerBtns.append(miniHpChip, resetPosBtn, collapseBtn);
    header.append(heading, headerBtns);
    this._bindDrag(header, root);

    // Body
    const body = document.createElement("div");
    body.className = "boss-encounter-gm-body";

    // Section 1: Active Phase & Live HP
    const hpSec = document.createElement("div");
    hpSec.className = "boss-encounter-gm-section";

    const phaseRow = document.createElement("div");
    phaseRow.className = "boss-encounter-gm-row";
    const phaseLabel = document.createElement("span");
    phaseLabel.className = "boss-encounter-gm-label";
    phaseLabel.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.ActivePhase", "Active Phase");
    const phaseStatus = document.createElement("span");
    phaseStatus.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.PhaseDefault", "Phase 1");
    phaseRow.append(phaseLabel, phaseStatus);

    const hpRow = document.createElement("div");
    hpRow.className = "boss-encounter-gm-row";
    const hpLabel = document.createElement("span");
    hpLabel.className = "boss-encounter-gm-label";
    hpLabel.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.BossHp", "Boss HP");
    const hpText = document.createElement("span");
    hpText.style.fontFamily = "var(--be-font-mono)";
    hpText.textContent = "100%";
    hpRow.append(hpLabel, hpText);

    const hpTrack = document.createElement("div");
    hpTrack.className = "boss-encounter-hp-track";
    hpTrack.style.height = "10px";
    const hpFill = document.createElement("div");
    hpFill.className = "boss-encounter-hp-fill";
    hpTrack.appendChild(hpFill);

    // Quick delta buttons: -20, -10, -5, +5, +10, +20
    const hpGrid = document.createElement("div");
    hpGrid.className = "boss-encounter-hp-grid";
    for (const delta of [-20, -10, -5, 5, 10, 20]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `boss-encounter-hp-btn ${delta < 0 ? "is-dmg" : "is-heal"}`;
      btn.textContent = delta > 0 ? `+${delta}` : String(delta);
      btn.addEventListener("click", () => {
        this._callbacks.onAdjustHp?.(delta);
      });
      hpGrid.appendChild(btn);
    }

    // Custom delta
    const customRow = document.createElement("div");
    customRow.className = "boss-encounter-custom-delta";
    const deltaInput = document.createElement("input");
    deltaInput.type = "number";
    deltaInput.className = "boss-encounter-input";
    deltaInput.placeholder = t("BOSS_ENCOUNTER.Overlays.GmPanel.CustomDelta", "Custom HP delta (e.g. -35)");
    deltaInput.setAttribute("aria-label", t("BOSS_ENCOUNTER.Overlays.GmPanel.CustomDelta", "Custom HP delta"));
    const applyDelta = () => {
      const val = Number(deltaInput.value.trim());
      if (!Number.isFinite(val) || val === 0) return;
      this._callbacks.onAdjustHp?.(val);
      deltaInput.value = "";
    };
    deltaInput.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        applyDelta();
      }
    });
    const applyBtn = document.createElement("button");
    applyBtn.type = "button";
    applyBtn.className = "boss-encounter-btn";
    applyBtn.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.Apply", "Apply");
    applyBtn.addEventListener("click", applyDelta);
    customRow.append(deltaInput, applyBtn);

    hpSec.append(phaseRow, hpRow, hpTrack, hpGrid, customRow);

    // Section 2: Next Phase & Terrain
    const phaseSec = document.createElement("div");
    phaseSec.className = "boss-encounter-gm-section";

    const nextRow = document.createElement("div");
    nextRow.className = "boss-encounter-gm-row";
    const nextLabel = document.createElement("span");
    nextLabel.className = "boss-encounter-gm-label";
    nextLabel.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.NextPhase", "Next Phase");
    const nextPhaseInfo = document.createElement("span");
    nextPhaseInfo.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.NoRemainingPhases", "No remaining phases");
    nextRow.append(nextLabel, nextPhaseInfo);

    const triggerPhaseBtn = document.createElement("button");
    triggerPhaseBtn.type = "button";
    triggerPhaseBtn.className = "boss-encounter-btn boss-encounter-btn-primary";
    triggerPhaseBtn.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.TriggerPhase", "Trigger Phase");
    triggerPhaseBtn.addEventListener("click", () => {
      this._callbacks.onTriggerPhase?.();
    });

    const terrainRow = document.createElement("div");
    terrainRow.className = "boss-encounter-gm-actions-2col";
    const previewTerrainBtn = document.createElement("button");
    previewTerrainBtn.type = "button";
    previewTerrainBtn.className = "boss-encounter-btn";
    previewTerrainBtn.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.PreviewTerrain", "Preview Terrain");
    previewTerrainBtn.addEventListener("click", () => {
      this._callbacks.onPreviewTerrain?.();
    });
    const clearTerrainBtn = document.createElement("button");
    clearTerrainBtn.type = "button";
    clearTerrainBtn.className = "boss-encounter-btn";
    clearTerrainBtn.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.ClearTerrain", "Clear Terrain");
    clearTerrainBtn.addEventListener("click", () => {
      this._callbacks.onClearTerrain?.();
    });
    terrainRow.append(previewTerrainBtn, clearTerrainBtn);

    phaseSec.append(nextRow, triggerPhaseBtn, terrainRow);

    // Section 2.5: Telegraphed AoE Danger Zones
    const telegraphSec = document.createElement("div");
    telegraphSec.className = "boss-encounter-gm-section";

    const telegraphLabel = document.createElement("div");
    telegraphLabel.className = "boss-encounter-gm-label";
    telegraphLabel.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.TelegraphHeading", "Telegraphed AoE");

    const shapesGrid = document.createElement("div");
    shapesGrid.className = "boss-encounter-telegraph-shapes";
    const shapeSpecs = [
      { id: "circle", label: t("BOSS_ENCOUNTER.Overlays.GmPanel.TelegraphCircle", "Circle") },
      { id: "cone", label: t("BOSS_ENCOUNTER.Overlays.GmPanel.TelegraphCone", "Cone") },
      { id: "line", label: t("BOSS_ENCOUNTER.Overlays.GmPanel.TelegraphLine", "Line") }
    ];
    const shapeBtns = new Map();
    for (const spec of shapeSpecs) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `boss-encounter-shape-btn${this._telegraphShape === spec.id ? " is-active" : ""}`;
      btn.dataset.shape = spec.id;
      btn.textContent = spec.label;
      btn.addEventListener("click", () => {
        this._telegraphShape = spec.id;
        for (const [id, b] of shapeBtns) {
          b.classList.toggle("is-active", id === spec.id);
        }
      });
      shapeBtns.set(spec.id, btn);
      shapesGrid.appendChild(btn);
    }

    const telegraphActions = document.createElement("div");
    telegraphActions.className = "boss-encounter-gm-actions-2col";
    const projectAoEBtn = document.createElement("button");
    projectAoEBtn.type = "button";
    projectAoEBtn.className = "boss-encounter-btn boss-encounter-btn-primary";
    projectAoEBtn.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.ProjectTelegraph", "Project AoE");
    projectAoEBtn.addEventListener("click", () => {
      this._callbacks.onTriggerTelegraph?.({ shape: this._telegraphShape });
    });
    const clearAoEsBtn = document.createElement("button");
    clearAoEsBtn.type = "button";
    clearAoEsBtn.className = "boss-encounter-btn";
    clearAoEsBtn.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.ClearTelegraphs", "Clear AoEs");
    clearAoEsBtn.addEventListener("click", () => {
      this._callbacks.onClearTelegraphs?.();
    });
    telegraphActions.append(projectAoEBtn, clearAoEsBtn);

    telegraphSec.append(telegraphLabel, shapesGrid, telegraphActions);

    // Section 3: Mythic & Force Outcome
    const stateSec = document.createElement("div");
    stateSec.className = "boss-encounter-gm-section";

    const mythicBtn = document.createElement("button");
    mythicBtn.type = "button";
    mythicBtn.className = "boss-encounter-btn";
    mythicBtn.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.MythicNow", "Mythic State Now");
    mythicBtn.addEventListener("click", () => {
      this._callbacks.onTriggerMythic?.();
    });

    const outcomeRow = document.createElement("div");
    outcomeRow.className = "boss-encounter-gm-actions-2col";
    const victoryBtn = document.createElement("button");
    victoryBtn.type = "button";
    victoryBtn.className = "boss-encounter-btn";
    victoryBtn.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.ForceVictory", "Force Victory");
    victoryBtn.addEventListener("click", () => {
      this._callbacks.onForceOutcome?.("victory");
    });
    const defeatBtn = document.createElement("button");
    defeatBtn.type = "button";
    defeatBtn.className = "boss-encounter-btn";
    defeatBtn.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.ForceDefeat", "Force Defeat");
    defeatBtn.addEventListener("click", () => {
      this._callbacks.onForceOutcome?.("defeat");
    });
    outcomeRow.append(victoryBtn, defeatBtn);

    stateSec.append(mythicBtn, outcomeRow);

    // Section 3.5: Legendary Actions, Resistances & Lair Action
    const legSec = document.createElement("div");
    legSec.className = "boss-encounter-gm-section";
    legSec.style.display = "none";

    const legActionsRow = document.createElement("div");
    legActionsRow.className = "boss-encounter-gm-leg-row";
    const legActionsLabel = document.createElement("span");
    legActionsLabel.className = "boss-encounter-gm-label";
    legActionsLabel.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.LegendaryActions", "Legendary Actions");
    const legActionsRight = document.createElement("div");
    legActionsRight.className = "boss-encounter-gm-pips-wrap";
    const legActionsPips = document.createElement("div");
    legActionsPips.className = "boss-encounter-gm-pips";
    const rechargeBtn = document.createElement("button");
    rechargeBtn.type = "button";
    rechargeBtn.className = "boss-encounter-icon-btn";
    rechargeBtn.title = t("BOSS_ENCOUNTER.Overlays.GmPanel.RechargeActions", "Recharge Legendary Actions");
    rechargeBtn.textContent = "↻";
    rechargeBtn.addEventListener("click", () => {
      this._callbacks.onRechargeLegendaryActions?.();
    });
    legActionsRight.append(legActionsPips, rechargeBtn);
    legActionsRow.append(legActionsLabel, legActionsRight);

    const legResRow = document.createElement("div");
    legResRow.className = "boss-encounter-gm-leg-row";
    const legResLabel = document.createElement("span");
    legResLabel.className = "boss-encounter-gm-label";
    legResLabel.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.LegendaryResistances", "Legendary Resistances");
    const legResPips = document.createElement("div");
    legResPips.className = "boss-encounter-gm-pips";
    legResRow.append(legResLabel, legResPips);

    const lairBtn = document.createElement("button");
    lairBtn.type = "button";
    lairBtn.className = "boss-encounter-btn";
    lairBtn.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.TriggerLair", "Trigger Lair Action");
    lairBtn.addEventListener("click", () => {
      this._callbacks.onTriggerLairAction?.();
    });

    legSec.append(legActionsRow, legResRow, lairBtn);

    // Section 4: Reinforcements
    const reinfSec = document.createElement("div");
    reinfSec.className = "boss-encounter-gm-section";
    const reinfLabel = document.createElement("div");
    reinfLabel.className = "boss-encounter-gm-label";
    reinfLabel.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.Reinforcements", "Reinforcements");
    const reinfList = document.createElement("div");
    reinfList.className = "boss-encounter-reinf-list";
    reinfSec.append(reinfLabel, reinfList);

    // Section 5: Stop Encounter (2-click confirmation)
    const stopSec = document.createElement("div");
    stopSec.className = "boss-encounter-gm-section";
    const stopBtn = document.createElement("button");
    stopBtn.type = "button";
    stopBtn.className = "boss-encounter-btn boss-encounter-btn-danger";
    stopBtn.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.StopEncounter", "Stop Encounter");
    stopBtn.addEventListener("click", () => {
      this._handleStopClick();
    });
    stopSec.appendChild(stopBtn);

    body.append(hpSec, phaseSec, telegraphSec, stateSec, legSec, reinfSec, stopSec);
    root.append(header, body);
    document.body.appendChild(root);

    this._root = root;
    this._elements = {
      bossTitle,
      miniHpChip,
      phaseStatus,
      hpText,
      hpFill,
      nextPhaseInfo,
      triggerPhaseBtn,
      mythicBtn,
      legSec,
      legActionsRow,
      legActionsPips,
      legResRow,
      legResPips,
      lairBtn,
      reinfSec,
      reinfList,
      stopBtn
    };
  }

  _handleStopClick() {
    const { stopBtn } = this._elements;
    if (this._stopArmed) {
      this._disarmStopConfirm();
      this._callbacks.onStopEncounter?.();
      return;
    }

    this._stopArmed = true;
    if (stopBtn) {
      stopBtn.classList.add("is-confirming");
      stopBtn.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.ConfirmStop", "Click again to confirm");
    }
    this._stopConfirmTimer = setTimeout(() => {
      this._disarmStopConfirm();
    }, 3200);
  }

  _disarmStopConfirm() {
    this._stopArmed = false;
    if (this._stopConfirmTimer !== null) {
      clearTimeout(this._stopConfirmTimer);
      this._stopConfirmTimer = null;
    }
    const { stopBtn } = this._elements;
    if (stopBtn) {
      stopBtn.classList.remove("is-confirming");
      stopBtn.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.StopEncounter", "Stop Encounter");
    }
  }

  _clampPosition(left, top) {
    if (!this._root) return { left, top };
    const winW = globalThis.window?.innerWidth ?? 1024;
    const winH = globalThis.window?.innerHeight ?? 768;
    const width = this._root.offsetWidth || 356;
    const height = this._root.offsetHeight || 220;
    const maxX = Math.max(8, winW - width - 8);
    const maxY = Math.max(8, winH - height - 8);
    return {
      left: Math.max(8, Math.min(maxX, Number(left) || 20)),
      top: Math.max(8, Math.min(maxY, Number(top) || 20))
    };
  }

  _restoreSavedPosition() {
    if (!this._root) return;
    try {
      const raw = globalThis.localStorage?.getItem?.(GM_PANEL_POS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Number.isFinite(parsed?.left) && Number.isFinite(parsed?.top)) {
        const clamped = this._clampPosition(parsed.left, parsed.top);
        this._root.style.left = `${clamped.left}px`;
        this._root.style.top = `${clamped.top}px`;
        this._root.style.bottom = "auto";
      }
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  _savePosition(left, top) {
    try {
      globalThis.localStorage?.setItem?.(GM_PANEL_POS_KEY, JSON.stringify({ left, top }));
    } catch {
      // Ignore storage errors
    }
  }

  _resetPosition() {
    try {
      globalThis.localStorage?.removeItem?.(GM_PANEL_POS_KEY);
    } catch {
      // Ignore storage errors
    }
    if (!this._root) return;
    this._root.style.left = "20px";
    this._root.style.bottom = "20px";
    this._root.style.top = "";
  }

  _renderLegendary(legendary) {
    const { legSec, legActionsRow, legActionsPips, legResRow, legResPips, lairBtn } = this._elements;
    if (!legSec) return;

    const showLeg = Boolean(legendary?.enabled);
    const showLair = Boolean(legendary?.lairActionEnabled);
    if (!showLeg && !showLair) {
      legSec.style.display = "none";
      return;
    }

    legSec.style.display = "flex";
    const actMax = Math.max(0, Number(legendary?.actions?.max ?? 0));
    const actVal = Math.max(0, Math.min(actMax, Number(legendary?.actions?.value ?? 0)));
    const resMax = Math.max(0, Number(legendary?.resistances?.max ?? 0));
    const resVal = Math.max(0, Math.min(resMax, Number(legendary?.resistances?.value ?? 0)));

    legActionsRow.style.display = showLeg && actMax > 0 ? "flex" : "none";
    legActionsPips.replaceChildren();
    if (showLeg && actMax > 0) {
      for (let i = 1; i <= actMax; i += 1) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `boss-encounter-gm-pip${i <= actVal ? " is-active" : ""}`;
        btn.textContent = i <= actVal ? "◆" : "◇";
        btn.title = `${i} / ${actMax}`;
        btn.addEventListener("click", () => {
          const target = i === actVal ? i - 1 : i;
          this._callbacks.onSetLegendaryAction?.(target);
        });
        legActionsPips.appendChild(btn);
      }
    }

    legResRow.style.display = showLeg && resMax > 0 ? "flex" : "none";
    legResPips.replaceChildren();
    if (showLeg && resMax > 0) {
      for (let i = 1; i <= resMax; i += 1) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `boss-encounter-gm-pip is-res${i <= resVal ? " is-active" : ""}`;
        btn.textContent = "🛡";
        btn.title = `${i} / ${resMax}`;
        btn.addEventListener("click", () => {
          const target = i === resVal ? i - 1 : i;
          this._callbacks.onSetLegendaryResistance?.(target);
        });
        legResPips.appendChild(btn);
      }
    }

    lairBtn.style.display = showLair ? "inline-flex" : "none";
    if (showLair) {
      const init = Number(legendary?.lairInitiative ?? 20);
      lairBtn.textContent = tf(
        "BOSS_ENCOUNTER.Overlays.GmPanel.TriggerLairInit",
        { init },
        `⚡ Lair Action (Init ${init})`
      );
    }
  }

  _renderReinforcements(reinforcements) {
    const { reinfSec, reinfList } = this._elements;
    if (!reinfList || !reinfSec) return;

    reinfList.replaceChildren();
    if (!reinforcements.length) {
      const empty = document.createElement("div");
      empty.style.fontSize = "0.76rem";
      empty.style.color = "var(--be-text-muted)";
      empty.textContent = t("BOSS_ENCOUNTER.Overlays.GmPanel.NoReinforcements", "No reinforcement groups configured.");
      reinfList.appendChild(empty);
      return;
    }

    for (let i = 0; i < reinforcements.length; i += 1) {
      const group = reinforcements[i] ?? {};
      const groupId = group.id ?? String(i);
      const name = group.name || `Group ${i + 1}`;
      const count = Array.isArray(group.tokenIds) ? group.tokenIds.length : Number(group.count ?? 0);
      const revealed = Boolean(group.revealed);

      const row = document.createElement("div");
      row.className = "boss-encounter-reinf-row";
      const label = document.createElement("span");
      label.textContent = count > 0 ? `${name} (${count})` : name;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "boss-encounter-btn";
      btn.style.padding = "0.24rem 0.55rem";
      btn.style.fontSize = "0.72rem";
      btn.textContent = revealed
        ? t("BOSS_ENCOUNTER.Overlays.GmPanel.Revealed", "Summoned")
        : t("BOSS_ENCOUNTER.Overlays.GmPanel.Summon", "Summon");
      btn.disabled = revealed;
      btn.addEventListener("click", () => {
        this._callbacks.onSummonReinforcement?.(groupId);
      });

      row.append(label, btn);
      reinfList.appendChild(row);
    }
  }

  _bindDrag(handle, root) {
    handle.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0) return;
      if (ev.target?.closest?.("button")) return;

      const rect = root.getBoundingClientRect();
      this._dragState = {
        offsetX: ev.clientX - rect.left,
        offsetY: ev.clientY - rect.top
      };

      root.style.left = `${rect.left}px`;
      root.style.top = `${rect.top}px`;
      root.style.bottom = "auto";
    });

    this._onPointerMove = (ev) => {
      if (!this._dragState || !this._root) return;
      const clamped = this._clampPosition(
        ev.clientX - this._dragState.offsetX,
        ev.clientY - this._dragState.offsetY
      );
      this._root.style.left = `${clamped.left}px`;
      this._root.style.top = `${clamped.top}px`;
    };

    this._onPointerUp = () => {
      if (this._dragState && this._root) {
        const left = parseFloat(this._root.style.left);
        const top = parseFloat(this._root.style.top);
        if (Number.isFinite(left) && Number.isFinite(top)) {
          this._savePosition(Math.round(left), Math.round(top));
        }
      }
      this._dragState = null;
    };

    globalThis.window?.addEventListener?.("pointermove", this._onPointerMove);
    globalThis.window?.addEventListener?.("pointerup", this._onPointerUp);
  }

  _teardownDragListeners() {
    if (this._onPointerMove) {
      globalThis.window?.removeEventListener?.("pointermove", this._onPointerMove);
      this._onPointerMove = null;
    }
    if (this._onPointerUp) {
      globalThis.window?.removeEventListener?.("pointerup", this._onPointerUp);
      this._onPointerUp = null;
    }
  }
}
