/**
 * @fileoverview Unified controller for all Boss Encounter combat & cinematic overlays.
 * Pure ES module safe to import in Node and Foundry VTT v14.
 */

import { IntroOverlay } from "./intro-overlay.mjs";
import { InitiativeStageOverlay } from "./initiative-stage.mjs";
import { BossBarOverlay } from "./boss-bar.mjs";
import { GmPanelOverlay } from "./gm-panel.mjs";
import { EndingOverlay } from "./ending-overlay.mjs";

export {
  IntroOverlay,
  InitiativeStageOverlay,
  BossBarOverlay,
  GmPanelOverlay,
  EndingOverlay
};

export class CombatOverlayController {
  constructor() {
    this.intro = new IntroOverlay();
    this.initiativeStage = new InitiativeStageOverlay();
    this.bossBar = new BossBarOverlay();
    this.gmPanel = new GmPanelOverlay();
    this.ending = new EndingOverlay();
  }

  /**
   * Display the fullscreen cinematic boss intro overlay.
   * @param {object} encounter
   * @param {object} [options]
   */
  showIntro(encounter, { onComplete, previewOnly } = {}) {
    this.intro.show(encounter, { onComplete, previewOnly });
  }

  /**
   * Display the 3-column interactive initiative stage.
   * @param {object} state
   * @param {object} [options]
   */
  showInitiativeStage(state, { onRoll, onBeginCombat, onRollNpcs, onTogglePublic, isGM } = {}) {
    this.initiativeStage.show(state, {
      onRoll,
      onBeginCombat,
      onRollNpcs,
      onTogglePublic,
      isGM
    });
  }

  /**
   * Update the active initiative stage state.
   * @param {object} state
   */
  updateInitiativeStage(state) {
    this.initiativeStage.update(state);
  }

  /**
   * Hide and clean up the initiative stage.
   */
  hideInitiativeStage() {
    this.initiativeStage.hide();
  }

  /**
   * Show the shared top-center boss HP bar HUD.
   * @param {object} barState
   */
  showBossBar(barState) {
    this.bossBar.show(barState);
  }

  /**
   * Update the shared boss HP bar HUD.
   * @param {object} barState
   */
  updateBossBar(barState) {
    this.bossBar.update(barState);
  }

  /**
   * Show a phase announcement banner above the boss bar.
   * @param {object} phaseData
   */
  announcePhase(phaseData) {
    this.bossBar.announcePhase(phaseData);
  }

  /**
   * Hide and clean up the boss bar HUD.
   */
  hideBossBar() {
    this.bossBar.hide();
  }

  /**
   * Show the floating / bottom-left docked GM Battle Director panel.
   * @param {object} panelState
   * @param {object} [callbacks]
   */
  showGmPanel(panelState, callbacks) {
    this.gmPanel.show(panelState, callbacks);
  }

  /**
   * Update the GM panel state.
   * @param {object} panelState
   */
  updateGmPanel(panelState) {
    this.gmPanel.update(panelState);
  }

  /**
   * Hide and clean up the GM panel.
   */
  hideGmPanel() {
    this.gmPanel.hide();
  }

  /**
   * Show Victory / Defeat / Mythic transition banner.
   * @param {object} [options]
   */
  showEnding({ outcome, title, subtitle, theme, durationMs } = {}) {
    this.ending.show({ outcome, title, subtitle, theme, durationMs });
  }

  /**
   * Hide and clean up every active overlay and timer.
   */
  hideAll() {
    this.intro.hide();
    this.initiativeStage.hide();
    this.bossBar.hide();
    this.gmPanel.hide();
    this.ending.hide();
  }
}
