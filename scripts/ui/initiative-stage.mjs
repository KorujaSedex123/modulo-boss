/**
 * @fileoverview 3-column Interactive Initiative Stage overlay for Foundry VTT v14.
 * Left: Initiative Order | Center: Interactive 3D rotating d20 | Right: Combat Controls.
 * Pure ES module using native DOM only (no jQuery).
 */

import { t, tf } from "../i18n.mjs";
import { Dice3DCanvas } from "./d20-3d.mjs";

const VALID_THEMES = new Set(["ember", "requiem", "prism", "nitrate"]);
const VALID_MODES = new Set(["normal", "advantage", "disadvantage"]);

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

export class InitiativeStageOverlay {
  constructor() {
    this._root = null;
    this._state = {};
    this._callbacks = {};
    this._isGM = false;
    this._rollMode = "normal";
    this._selectedNpcIds = new Set();
    this._rollAnimTimer = null;
    this._dice3d = null;
    this._activeTargetId = null;
    this._lastAnimatedSeq = 0;
    this._dragState = null;
    this._suppressNextD20Click = false;
    this._onPointerMove = null;
    this._onPointerUp = null;
    this._onKeyDown = null;
    this._elements = {};
  }

  /**
   * Show the 3-column initiative stage.
   * @param {object} state
   * @param {object} [callbacks]
   */
  show(state = {}, callbacks = {}) {
    if (typeof document === "undefined" || !document.body) return;

    this.hide();

    this._state = state ?? {};
    this._callbacks = callbacks ?? {};
    this._isGM = typeof callbacks?.isGM === "boolean"
      ? callbacks.isGM
      : Boolean(state?.isGM ?? globalThis.game?.user?.isGM ?? true);
    this._rollMode = VALID_MODES.has(state?.rollMode) ? state.rollMode : "normal";
    this._selectedNpcIds.clear();
    this._activeTargetId = null;
    this._lastAnimatedSeq = Number(state?.lastRollSeq || 0);

    const npcs = this._extractNpcs(this._state);
    for (const npc of npcs) {
      if (npc.selected !== false) {
        this._selectedNpcIds.add(npc.id);
      }
    }

    this._buildDom();
    this.update(this._state);
  }

  /**
   * Update state in-place without tearing down user inputs or focus.
   * @param {object} state
   */
  update(state = {}) {
    if (!this._root) return;
    this._state = { ...this._state, ...state };

    const theme = resolveTheme(this._state?.theme ?? this._state?.encounter?.look?.theme);
    this._applyThemeClass(theme);
    this._dice3d?.refreshTheme();

    const title = this._state?.title
      || this._state?.encounter?.narrative?.title
      || this._state?.encounter?.name
      || "Boss Encounter";
    if (this._elements.title) {
      this._elements.title.textContent = title;
    }

    this._renderInitiativeList();
    this._renderControlsState();
    this._syncD20Readout();
  }

  /**
   * Hide and clean up all DOM nodes, 3D canvas, and timers.
   */
  hide() {
    this._teardownInteractionListeners();
    if (this._rollAnimTimer !== null) {
      clearTimeout(this._rollAnimTimer);
      this._rollAnimTimer = null;
    }
    if (this._dice3d) {
      this._dice3d.destroy();
      this._dice3d = null;
    }
    if (this._root) {
      this._root.remove();
      this._root = null;
    }
    this._elements = {};
    this._callbacks = {};
    this._selectedNpcIds.clear();
    this._activeTargetId = null;
    this._lastAnimatedSeq = 0;
    this._dragState = null;
    this._suppressNextD20Click = false;
  }

  _applyThemeClass(theme) {
    if (!this._root) return;
    for (const themeName of VALID_THEMES) {
      this._root.classList.remove(`boss-encounter-theme-${themeName}`);
    }
    this._root.classList.add(`boss-encounter-theme-${theme}`);
  }

  _buildDom() {
    const theme = resolveTheme(this._state?.theme ?? this._state?.encounter?.look?.theme);
    const photosensitive = isPhotosensitive();

    const root = document.createElement("div");
    root.id = "boss-encounter-initiative-stage";
    root.className = [
      "boss-encounter-overlay",
      "boss-encounter-themed",
      `boss-encounter-theme-${theme}`,
      photosensitive ? "boss-encounter-photosensitive" : ""
    ].filter(Boolean).join(" ");
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");

    // Header
    const header = document.createElement("div");
    header.className = "boss-encounter-stage-header";
    const kicker = document.createElement("div");
    kicker.className = "boss-encounter-stage-kicker";
    kicker.textContent = t("BOSS_ENCOUNTER.Overlays.Initiative.Title", "Roll Initiative");
    const titleEl = document.createElement("h2");
    titleEl.className = "boss-encounter-stage-title";
    header.append(kicker, titleEl);
    root.appendChild(header);

    // 3-column grid
    const grid = document.createElement("div");
    grid.className = "boss-encounter-stage-grid";

    // Column 1: Initiative Order
    const colOrder = document.createElement("section");
    colOrder.className = "boss-encounter-stage-col boss-encounter-panel-glow";
    const orderTitle = document.createElement("h3");
    orderTitle.className = "boss-encounter-col-title";
    const orderLabel = document.createElement("span");
    orderLabel.textContent = t("BOSS_ENCOUNTER.Overlays.Initiative.OrderHeading", "Initiative Order");
    const orderCount = document.createElement("span");
    orderCount.textContent = "0";
    orderTitle.append(orderLabel, orderCount);
    const listEl = document.createElement("div");
    listEl.className = "boss-encounter-init-list";
    colOrder.append(orderTitle, listEl);

    // Column 2: Interactive 3D D20
    const colDie = document.createElement("section");
    colDie.className = "boss-encounter-stage-col boss-encounter-d20-stage boss-encounter-panel-glow";
    const dieTitle = document.createElement("h3");
    dieTitle.className = "boss-encounter-col-title";
    dieTitle.style.width = "100%";
    dieTitle.textContent = t("BOSS_ENCOUNTER.Overlays.Initiative.YourInitiative", "Your Initiative");

    const targetPill = document.createElement("div");
    targetPill.className = "boss-encounter-target-pill";
    targetPill.textContent = "";

    const pedestal = document.createElement("div");
    pedestal.className = "boss-encounter-d20-pedestal";
    const aura = document.createElement("div");
    aura.className = "boss-encounter-d20-aura";
    const d20Btn = document.createElement("button");
    d20Btn.type = "button";
    d20Btn.className = "boss-encounter-d20-btn";
    d20Btn.title = t("BOSS_ENCOUNTER.Overlays.Initiative.ClickDieHint", "Click to roll initiative");

    const canvasHost = document.createElement("div");
    canvasHost.className = "boss-encounter-d20-canvas-host";
    d20Btn.appendChild(canvasHost);
    d20Btn.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0) return;
      this._dragState = {
        pointerId: ev.pointerId,
        startX: ev.clientX,
        startY: ev.clientY,
        lastX: ev.clientX,
        lastY: ev.clientY,
        moved: false
      };
    });
    d20Btn.addEventListener("click", () => {
      if (this._suppressNextD20Click) {
        this._suppressNextD20Click = false;
        return;
      }
      this._handleRollClick(false);
    });
    pedestal.append(aura, d20Btn);

    const d20Value = document.createElement("div");
    d20Value.className = "boss-encounter-d20-total-badge";
    d20Value.textContent = "d20";

    // Roll modes (Normal / Advantage / Disadvantage)
    const modesWrap = document.createElement("div");
    modesWrap.className = "boss-encounter-roll-modes";
    const modeLabels = {
      normal: t("BOSS_ENCOUNTER.Overlays.Initiative.RollModeNormal", "Normal"),
      advantage: t("BOSS_ENCOUNTER.Overlays.Initiative.RollModeAdvantage", "Advantage"),
      disadvantage: t("BOSS_ENCOUNTER.Overlays.Initiative.RollModeDisadvantage", "Disadvantage")
    };
    const modeBtns = {};
    for (const mode of ["normal", "advantage", "disadvantage"]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "boss-encounter-mode-btn";
      btn.textContent = modeLabels[mode];
      if (mode === this._rollMode) btn.classList.add("is-active");
      btn.addEventListener("click", () => {
        this._rollMode = mode;
        for (const [k, b] of Object.entries(modeBtns)) {
          b.classList.toggle("is-active", k === mode);
        }
      });
      modeBtns[mode] = btn;
      modesWrap.appendChild(btn);
    }

    // Manual input + Roll button
    const manualRow = document.createElement("div");
    manualRow.className = "boss-encounter-manual-row";
    const manualInput = document.createElement("input");
    manualInput.type = "number";
    manualInput.className = "boss-encounter-input boss-encounter-manual-input";
    manualInput.placeholder = t("BOSS_ENCOUNTER.Overlays.Initiative.ManualInput", "Manual");
    manualInput.setAttribute("aria-label", t("BOSS_ENCOUNTER.Overlays.Initiative.ManualInput", "Manual initiative value"));
    manualInput.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        this._handleRollClick(true);
      }
    });

    const rollBtn = document.createElement("button");
    rollBtn.type = "button";
    rollBtn.className = "boss-encounter-btn boss-encounter-btn-primary";
    rollBtn.textContent = t("BOSS_ENCOUNTER.Overlays.Initiative.RollD20", "Roll d20");
    rollBtn.addEventListener("click", () => {
      const hasManual = manualInput.value.trim() !== "";
      this._handleRollClick(hasManual);
    });
    manualRow.append(manualInput, rollBtn);

    const statusLine = document.createElement("div");
    statusLine.className = "boss-encounter-roll-status";
    statusLine.textContent = t("BOSS_ENCOUNTER.Overlays.Initiative.RollHint", "Click the d20 or enter a tabletop total.");

    const shortcutHint = document.createElement("div");
    shortcutHint.className = "boss-encounter-shortcut-hint";
    shortcutHint.textContent = t(
      "BOSS_ENCOUNTER.Overlays.Initiative.ShortcutHint",
      "Space or R to roll · Drag d20 to inspect"
    );

    colDie.append(dieTitle, targetPill, pedestal, d20Value, modesWrap, manualRow, statusLine, shortcutHint);

    // Column 3: Combat Controls
    const colCtrl = document.createElement("section");
    colCtrl.className = "boss-encounter-stage-col boss-encounter-panel-glow";
    const ctrlTitle = document.createElement("h3");
    ctrlTitle.className = "boss-encounter-col-title";
    ctrlTitle.textContent = t("BOSS_ENCOUNTER.Overlays.Initiative.ControlsHeading", "Combat Controls");

    const ctrlBody = document.createElement("div");
    ctrlBody.className = "boss-encounter-controls-body";

    // Public/Private toggle row
    const publicRow = document.createElement("label");
    publicRow.className = "boss-encounter-toggle-row";
    const publicText = document.createElement("span");
    publicText.textContent = t("BOSS_ENCOUNTER.Overlays.Initiative.PublicRolls", "Public Monster Rolls");
    const switchWrap = document.createElement("span");
    switchWrap.className = "boss-encounter-switch";
    const publicCheckbox = document.createElement("input");
    publicCheckbox.type = "checkbox";
    publicCheckbox.checked = Boolean(this._state?.publicMonsterRolls ?? this._state?.publicRolls ?? true);
    publicCheckbox.addEventListener("change", () => {
      this._callbacks.onTogglePublic?.(publicCheckbox.checked);
    });
    const switchTrack = document.createElement("span");
    switchTrack.className = "boss-encounter-switch-track";
    switchWrap.append(publicCheckbox, switchTrack);
    publicRow.append(publicText, switchWrap);

    // NPC selection box
    const npcBox = document.createElement("div");
    npcBox.className = "boss-encounter-npc-box";

    const ctrlFooter = document.createElement("div");
    ctrlFooter.className = "boss-encounter-controls-footer";

    const rollNpcsBtn = document.createElement("button");
    rollNpcsBtn.type = "button";
    rollNpcsBtn.className = "boss-encounter-btn";
    rollNpcsBtn.textContent = t("BOSS_ENCOUNTER.Overlays.Initiative.RollSelectedNpcs", "Roll Selected NPCs");
    rollNpcsBtn.addEventListener("click", () => {
      this._dice3d?.startPreRoll();
      this._callbacks.onRollNpcs?.({
        npcIds: Array.from(this._selectedNpcIds),
        rollMode: this._rollMode
      });
    });

    const beginBtn = document.createElement("button");
    beginBtn.type = "button";
    beginBtn.className = "boss-encounter-btn boss-encounter-btn-primary";
    beginBtn.textContent = t("BOSS_ENCOUNTER.Overlays.Initiative.BeginCombat", "Begin Combat");
    beginBtn.addEventListener("click", () => {
      this._callbacks.onBeginCombat?.();
    });

    const playerWaitNotice = document.createElement("div");
    playerWaitNotice.className = "boss-encounter-roll-status";
    playerWaitNotice.style.display = "none";
    playerWaitNotice.textContent = t("BOSS_ENCOUNTER.Overlays.Initiative.WaitingForGm", "Waiting for the GM to begin combat...");

    ctrlFooter.append(rollNpcsBtn, beginBtn, playerWaitNotice);
    ctrlBody.append(publicRow, npcBox, ctrlFooter);
    colCtrl.append(ctrlTitle, ctrlBody);

    grid.append(colOrder, colDie, colCtrl);
    root.appendChild(grid);
    document.body.appendChild(root);

    this._dice3d = new Dice3DCanvas(canvasHost, { size: 176, photosensitive });
    this._bindInteractionListeners();

    this._root = root;
    this._elements = {
      title: titleEl,
      orderCount,
      listEl,
      targetPill,
      d20Btn,
      d20Value,
      manualInput,
      rollBtn,
      statusLine,
      publicRow,
      publicCheckbox,
      npcBox,
      rollNpcsBtn,
      beginBtn,
      playerWaitNotice
    };
  }

  _extractCombatants(state) {
    const raw = state?.combatants ?? state?.entries ?? state?.participants ?? [];
    if (!Array.isArray(raw)) return [];
    const currentUserId = globalThis.game?.user?.id ?? "";
    return raw.map((c, idx) => {
      const explicitOwned = c.isOwnedByCurrentUser ?? c.isOwner ?? c.owned;
      const ownerListOwned = Boolean(
        currentUserId &&
        Array.isArray(c.ownerUserIds) &&
        c.ownerUserIds.includes(currentUserId)
      );
      return {
        id: c.id ?? c.tokenId ?? c.actorUuid ?? `combatant-${idx}`,
        tokenId: c.tokenId ?? c.id ?? "",
        name: c.name ?? "Combatant",
        img: c.img ?? c.portrait ?? c.texture ?? "",
        formula: c.formula ?? "1d20",
        initiative: typeof c.initiative === "number" && Number.isFinite(c.initiative) ? c.initiative : null,
        rolled: Boolean(c.rolled ?? (typeof c.initiative === "number" && Number.isFinite(c.initiative))),
        lastDie: typeof c.lastDie === "number" && Number.isFinite(c.lastDie) ? c.lastDie : null,
        lastBreakdown: c.lastBreakdown ?? "",
        isBoss: Boolean(c.isBoss),
        isNpc: Boolean(c.isNpc ?? c.isNPC ?? (!c.isPlayer && c.hasPlayerOwner === false)),
        isOwned: explicitOwned !== undefined ? Boolean(explicitOwned) : ownerListOwned,
        hidden: Boolean(c.hidden),
        selected: c.selected
      };
    });
  }

  _extractNpcs(state) {
    return this._extractCombatants(state).filter((c) => c.isNpc || c.isBoss);
  }

  _resolveActiveTarget(combatants) {
    if (!Array.isArray(combatants) || combatants.length === 0) return null;
    if (this._activeTargetId) {
      const match = combatants.find((c) => c.id === this._activeTargetId);
      if (match) return match;
    }
    if (this._isGM) {
      return combatants.find((c) => c.isBoss) ?? combatants[0] ?? null;
    }
    return combatants.find((c) => c.isOwned) ?? null;
  }

  _renderInitiativeList() {
    const { listEl, orderCount } = this._elements;
    if (!listEl) return;

    const all = this._extractCombatants(this._state);
    const visible = this._isGM ? all : all.filter((c) => !c.hidden);

    visible.sort((a, b) => {
      if (a.initiative !== null && b.initiative !== null) return b.initiative - a.initiative;
      if (a.initiative !== null) return -1;
      if (b.initiative !== null) return 1;
      if (a.isBoss !== b.isBoss) return a.isBoss ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    const activeTarget = this._resolveActiveTarget(visible);
    if (activeTarget && !this._activeTargetId) {
      this._activeTargetId = activeTarget.id;
    }

    if (orderCount) orderCount.textContent = String(visible.length);
    listEl.replaceChildren();

    if (visible.length === 0) {
      const empty = document.createElement("div");
      empty.className = "boss-encounter-roll-status";
      empty.textContent = t("BOSS_ENCOUNTER.Overlays.Initiative.NoCombatants", "No combatants registered yet.");
      listEl.appendChild(empty);
      return;
    }

    const roleBoss = t("BOSS_ENCOUNTER.Overlays.Initiative.RoleBoss", "Boss");
    const roleAdversary = t("BOSS_ENCOUNTER.Overlays.Initiative.RoleAdversary", "Adversary");
    const roleHero = t("BOSS_ENCOUNTER.Overlays.Initiative.RoleHero", "Hero");
    const rollRowHint = t("BOSS_ENCOUNTER.Overlays.Initiative.RollRowHint", "Roll initiative for this combatant");

    for (const c of visible) {
      const row = document.createElement("div");
      row.className = "boss-encounter-init-row";
      if (c.isBoss) row.classList.add("is-boss");
      if (c.isOwned) row.classList.add("is-owned");
      if (activeTarget && activeTarget.id === c.id) row.classList.add("is-target");

      if (this._isGM || c.isOwned) {
        row.classList.add("is-selectable");
        row.addEventListener("click", () => {
          this._activeTargetId = c.id;
          this._renderInitiativeList();
          this._syncD20Readout();
        });
      }

      const avatar = document.createElement("img");
      avatar.className = "boss-encounter-init-avatar";
      if (c.img) {
        avatar.src = c.img;
      }
      avatar.alt = c.name;

      const meta = document.createElement("div");
      meta.className = "boss-encounter-init-meta";
      const nameEl = document.createElement("div");
      nameEl.className = "boss-encounter-init-name";
      nameEl.textContent = c.name;
      const tagEl = document.createElement("div");
      tagEl.className = "boss-encounter-init-tag";
      tagEl.textContent = c.isBoss ? roleBoss : c.isNpc ? roleAdversary : roleHero;
      meta.append(nameEl, tagEl);

      const scoreWrap = document.createElement("div");
      scoreWrap.className = "boss-encounter-init-score-wrap";

      const scoreEl = document.createElement("div");
      scoreEl.className = "boss-encounter-init-score";
      if (c.initiative !== null) {
        scoreEl.textContent = String(c.initiative);
      } else {
        scoreEl.classList.add("is-pending");
        scoreEl.textContent = "...";
      }
      scoreWrap.appendChild(scoreEl);

      if (this._isGM || c.isOwned) {
        const quickBtn = document.createElement("button");
        quickBtn.type = "button";
        quickBtn.className = "boss-encounter-row-roll-btn";
        quickBtn.title = rollRowHint;
        quickBtn.setAttribute("aria-label", `${rollRowHint}: ${c.name}`);
        quickBtn.innerHTML = '<i class="fas fa-dice-d20"></i>';
        quickBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          this._handleRollClick(false, c.id);
        });
        scoreWrap.appendChild(quickBtn);
      }

      row.append(avatar, meta, scoreWrap);
      listEl.appendChild(row);
    }
  }

  _renderControlsState() {
    const {
      publicRow,
      publicCheckbox,
      npcBox,
      rollNpcsBtn,
      beginBtn,
      playerWaitNotice
    } = this._elements;

    if (publicCheckbox) {
      publicCheckbox.checked = Boolean(this._state?.publicMonsterRolls ?? this._state?.publicRolls ?? true);
    }

    if (!this._isGM) {
      if (publicRow) publicRow.style.display = "none";
      if (npcBox) npcBox.style.display = "none";
      if (rollNpcsBtn) rollNpcsBtn.style.display = "none";
      if (beginBtn) beginBtn.style.display = "none";
      if (playerWaitNotice) playerWaitNotice.style.display = "block";
      return;
    }

    if (publicRow) publicRow.style.display = "flex";
    if (npcBox) npcBox.style.display = "flex";
    if (rollNpcsBtn) rollNpcsBtn.style.display = "inline-flex";
    if (beginBtn) beginBtn.style.display = "inline-flex";
    if (playerWaitNotice) playerWaitNotice.style.display = "none";

    if (npcBox) {
      const npcs = this._extractNpcs(this._state);
      for (const npc of npcs) {
        if (!this._selectedNpcIds.has(npc.id) && npc.selected === true) {
          this._selectedNpcIds.add(npc.id);
        }
      }
      npcBox.replaceChildren();
      if (npcs.length === 0) {
        const empty = document.createElement("div");
        empty.className = "boss-encounter-roll-status";
        empty.textContent = t("BOSS_ENCOUNTER.Overlays.Initiative.NoNpcs", "No NPCs / Boss selected.");
        npcBox.appendChild(empty);
      } else {
        for (const npc of npcs) {
          const item = document.createElement("label");
          item.className = "boss-encounter-npc-item";
          const cb = document.createElement("input");
          cb.type = "checkbox";
          cb.checked = this._selectedNpcIds.has(npc.id);
          cb.addEventListener("change", () => {
            if (cb.checked) this._selectedNpcIds.add(npc.id);
            else this._selectedNpcIds.delete(npc.id);
            this._updateNpcBtnLabel();
          });
          const label = document.createElement("span");
          label.textContent = npc.initiative !== null ? `${npc.name} (${npc.initiative})` : npc.name;
          item.append(cb, label);
          npcBox.appendChild(item);
        }
      }
    }

    this._updateNpcBtnLabel();
  }

  _updateNpcBtnLabel() {
    if (!this._elements.rollNpcsBtn) return;
    const count = this._selectedNpcIds.size;
    const baseLabel = t("BOSS_ENCOUNTER.Overlays.Initiative.RollSelectedNpcs", "Roll Selected NPCs");
    this._elements.rollNpcsBtn.textContent = count > 0
      ? `${baseLabel} (${count})`
      : baseLabel;
  }

  _syncD20Readout() {
    const { d20Value, statusLine, targetPill } = this._elements;
    const combatants = this._extractCombatants(this._state);
    const activeTarget = this._resolveActiveTarget(combatants);

    if (targetPill) {
      targetPill.textContent = activeTarget
        ? tf("BOSS_ENCOUNTER.Overlays.Initiative.RollingFor", { name: activeTarget.name }, `Rolling for: ${activeTarget.name}`)
        : "";
      targetPill.style.display = activeTarget ? "inline-flex" : "none";
    }

    const seq = Number(this._state?.lastRollSeq || 0);
    if (seq > this._lastAnimatedSeq) {
      this._lastAnimatedSeq = seq;
      const targetFace = this._state?.lastRollDie ?? this._state?.lastRoll;
      if (targetFace !== null && targetFace !== undefined) {
        const numericFace = Number(targetFace);
        const isManualOverride = String(this._state?.lastRollBreakdown || "").includes("Manual =");
        this._dice3d?.rollTo(numericFace, {
          durationMs: isManualOverride ? 520 : 950,
          isCrit: numericFace === 20,
          isFumble: numericFace === 1,
          labelOverride: isManualOverride ? String(this._state.lastRoll) : null
        });
      }
    }

    if (!d20Value) return;
    const displayCombatant = activeTarget && activeTarget.initiative !== null
      ? activeTarget
      : (combatants.find((c) => c.isOwned && c.initiative !== null)
        ?? (this._state?.lastRoll !== null && this._state?.lastRoll !== undefined
          ? { initiative: this._state.lastRoll }
          : null));

    if (displayCombatant && displayCombatant.initiative !== null && displayCombatant.initiative !== undefined) {
      d20Value.textContent = tf(
        "BOSS_ENCOUNTER.Overlays.Initiative.TotalBadge",
        { total: displayCombatant.initiative },
        `Total: ${displayCombatant.initiative}`
      );
      d20Value.classList.add("has-value");
    } else {
      d20Value.textContent = "d20";
      d20Value.classList.remove("has-value");
    }

    const breakdown = activeTarget?.lastBreakdown || this._state?.lastRollBreakdown;
    if (statusLine && breakdown) {
      statusLine.textContent = breakdown;
    }
  }

  _handleRollClick(preferManual, explicitTargetId = null) {
    const { d20Btn, d20Value, manualInput, statusLine } = this._elements;
    const combatants = this._extractCombatants(this._state);
    if (explicitTargetId) {
      this._activeTargetId = explicitTargetId;
    }
    const targetCombatant = explicitTargetId
      ? combatants.find((c) => c.id === explicitTargetId)
      : this._resolveActiveTarget(combatants);

    const rawManual = manualInput?.value?.trim() ?? "";
    let manualValue = null;
    if (preferManual && rawManual !== "") {
      const parsed = Number(rawManual);
      if (Number.isFinite(parsed)) {
        manualValue = parsed;
      }
    } else if (!preferManual && rawManual !== "" && manualInput === document.activeElement) {
      const parsed = Number(rawManual);
      if (Number.isFinite(parsed)) {
        manualValue = parsed;
      }
    }

    if (manualValue !== null && manualInput) {
      manualInput.value = "";
    }

    if (d20Btn && !isPhotosensitive()) {
      d20Btn.classList.remove("is-rolling");
      void d20Btn.offsetWidth;
      d20Btn.classList.add("is-rolling");
      if (this._rollAnimTimer !== null) clearTimeout(this._rollAnimTimer);
      this._rollAnimTimer = setTimeout(() => {
        d20Btn.classList.remove("is-rolling");
        this._rollAnimTimer = null;
      }, 740);
    }

    if (manualValue !== null) {
      this._dice3d?.rollTo(manualValue, { durationMs: 520, labelOverride: String(manualValue) });
    } else {
      this._dice3d?.startPreRoll();
    }

    const payload = {
      participantId: targetCombatant?.id ?? null,
      combatantId: targetCombatant?.id ?? null,
      rollMode: this._rollMode,
      mode: this._rollMode,
      advantage: this._rollMode === "advantage",
      disadvantage: this._rollMode === "disadvantage",
      manualValue
    };

    if (manualValue !== null) {
      if (d20Value) {
        d20Value.textContent = tf(
          "BOSS_ENCOUNTER.Overlays.Initiative.TotalBadge",
          { total: manualValue },
          `Total: ${manualValue}`
        );
        d20Value.classList.add("has-value");
      }
      if (statusLine) {
        statusLine.textContent = tf(
          "BOSS_ENCOUNTER.Overlays.Initiative.ManualSubmitted",
          { total: manualValue },
          `Submitted manual total: ${manualValue}`
        );
      }
    } else if (statusLine) {
      const modeText = t(
        `BOSS_ENCOUNTER.Overlays.Initiative.RollMode${this._rollMode[0].toUpperCase()}${this._rollMode.slice(1)}`,
        this._rollMode
      );
      statusLine.textContent = tf(
        "BOSS_ENCOUNTER.Overlays.Initiative.RollingStatus",
        { mode: modeText },
        `Rolling (${modeText})...`
      );
    }

    this._callbacks.onRoll?.(payload);
  }

  _bindInteractionListeners() {
    this._teardownInteractionListeners();

    this._onPointerMove = (ev) => {
      if (!this._dragState || ev.pointerId !== this._dragState.pointerId) return;
      const dx = ev.clientX - this._dragState.lastX;
      const dy = ev.clientY - this._dragState.lastY;
      if (!this._dragState.moved) {
        const dist = Math.hypot(ev.clientX - this._dragState.startX, ev.clientY - this._dragState.startY);
        if (dist > 6) {
          this._dragState.moved = true;
        }
      }
      if (this._dragState.moved) {
        this._dice3d?.rotateByDrag(dx, dy);
      }
      this._dragState.lastX = ev.clientX;
      this._dragState.lastY = ev.clientY;
    };

    this._onPointerUp = (ev) => {
      if (!this._dragState || ev.pointerId !== this._dragState.pointerId) return;
      if (this._dragState.moved) {
        this._suppressNextD20Click = true;
        setTimeout(() => {
          this._suppressNextD20Click = false;
        }, 0);
      }
      this._dragState = null;
    };

    this._onKeyDown = (ev) => {
      if (!this._root) return;
      const key = ev.key;
      const isRollKey = key === " " || ev.code === "Space" || key === "r" || key === "R";
      if (!isRollKey) return;
      const tag = ev.target?.tagName?.toUpperCase?.() ?? "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || ev.target?.isContentEditable) {
        return;
      }
      ev.preventDefault();
      this._handleRollClick(false);
    };

    globalThis.window?.addEventListener?.("pointermove", this._onPointerMove);
    globalThis.window?.addEventListener?.("pointerup", this._onPointerUp);
    globalThis.window?.addEventListener?.("pointercancel", this._onPointerUp);
    globalThis.window?.addEventListener?.("keydown", this._onKeyDown);
  }

  _teardownInteractionListeners() {
    if (this._onPointerMove) {
      globalThis.window?.removeEventListener?.("pointermove", this._onPointerMove);
      this._onPointerMove = null;
    }
    if (this._onPointerUp) {
      globalThis.window?.removeEventListener?.("pointerup", this._onPointerUp);
      globalThis.window?.removeEventListener?.("pointercancel", this._onPointerUp);
      this._onPointerUp = null;
    }
    if (this._onKeyDown) {
      globalThis.window?.removeEventListener?.("keydown", this._onKeyDown);
      this._onKeyDown = null;
    }
  }
}
