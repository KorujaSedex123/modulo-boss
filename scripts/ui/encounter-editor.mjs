import {
  MODULE_ID,
  THEMES,
  LAYOUTS,
  SHAKE_LEVELS,
  INITIATIVE_MODES,
  PLACEMENT_MODES,
  MAX_PHASES,
  SETTINGS_KEYS
} from "../constants.mjs";
import {
  createDefaultEncounter,
  normalizeEncounter,
  validateEncounter,
  serializeEncounter,
  parseEncounterJson,
  extractVisualProfile,
  applyVisualProfile
} from "../schema.mjs";
import { FX_CATALOG } from "../fx/shader-presets.mjs";
import { SystemAdapter } from "../system-adapter.mjs";
import { t } from "../i18n.mjs";

const BaseApp =
  globalThis.foundry?.applications?.api?.HandlebarsApplicationMixin &&
  globalThis.foundry?.applications?.api?.ApplicationV2
    ? globalThis.foundry.applications.api.HandlebarsApplicationMixin(
        globalThis.foundry.applications.api.ApplicationV2
      )
    : class {};

export const EDITOR_TEMPLATE_PATH = `modules/${MODULE_ID}/templates/encounter-editor.hbs`;

export const EDITOR_PARTIAL_PATHS = Object.freeze({
  look: `modules/${MODULE_ID}/templates/partials/tab-look.hbs`,
  narrative: `modules/${MODULE_ID}/templates/partials/tab-narrative.hbs`,
  effects: `modules/${MODULE_ID}/templates/partials/tab-effects.hbs`,
  audio: `modules/${MODULE_ID}/templates/partials/tab-audio.hbs`,
  timing: `modules/${MODULE_ID}/templates/partials/tab-timing.hbs`,
  combat: `modules/${MODULE_ID}/templates/partials/tab-combat.hbs`,
  phases: `modules/${MODULE_ID}/templates/partials/tab-phases.hbs`
});

const WORKFLOW_TABS = Object.freeze([
  { id: "look", num: 1, label: "Look" },
  { id: "narrative", num: 2, label: "Narrative" },
  { id: "effects", num: 3, label: "Boss effects" },
  { id: "audio", num: 4, label: "Audio" },
  { id: "timing", num: 5, label: "Timing" },
  { id: "combat", num: 6, label: "Combat" },
  { id: "phases", num: 7, label: "Bar & phases" }
]);

const THEME_META = Object.freeze({
  ember: { label: "Ember", description: "Volcanic gold & crimson" },
  requiem: { label: "Requiem", description: "Gothic silver & violet" },
  prism: { label: "Prism", description: "Astral cyan & magenta" },
  nitrate: { label: "Nitrate", description: "Noir sepia & aged brass" }
});

const LAYOUT_META = Object.freeze({
  centred: { label: "Centred", description: "Emblem portrait above title" },
  "art-left": { label: "Art left", description: "Boss art framed on left" },
  "art-right": { label: "Art right", description: "Boss art framed on right" },
  "full-bleed": { label: "Full bleed", description: "Backdrop edge-to-edge art" }
});

const INITIATIVE_META = Object.freeze({
  stage: "Stage — Cinematic interactive d20 handoff",
  native: "Native — Foundry / PF2e / 5e Combat Tracker",
  tabletop: "Tabletop — Physical dice & manual initiative"
});

const PLACEMENT_META = Object.freeze({
  "if-missing": "Se faltar token no mapa (Padrão)",
  always: "Sempre posicionar ao iniciar",
  existing: "Usar apenas token existente"
});

const STARTER_TEMPLATES = Object.freeze([
  {
    id: "tpl-dragon-boss",
    name: "Dragon Boss",
    icon: "fa-dragon",
    theme: "ember",
    build: () => ({
      name: "Ignis, Ash-Wing Wyrm",
      look: {
        theme: "ember",
        layout: "art-left",
        shaderEffect: "hellbreach",
        effectIntensity: 1.2,
        screenShake: "strong",
        startLight: false
      },
      narrative: {
        title: "Ignis, Ash-Wing Wyrm",
        subtitle: "Sovereign of the Scorched Caldera",
        introQuote: "Kneel before the ember that outlived the stars.",
        victoryTitle: "Wyrm Slain",
        victorySubtitle: "The caldera cools in breathless silence.",
        defeatTitle: "Consumed by Cinder",
        defeatSubtitle: "Only ash remains where heroes stood."
      },
      effects: {
        arrivalPreset: "hellbreach",
        phaseDefaultPreset: "magma-burst",
        terrainPreset: "magma-cracks",
        defeatPreset: "inferno-burnout"
      },
      barAndPhases: {
        showBar: true,
        showExactHpToPlayers: false,
        showPercentage: true,
        phases: [
          {
            name: "Wingbeat Tempest",
            subtitle: "Blazing Gales",
            hpPercent: 75,
            announcement: "Ignis takes flight, scattering burning embers!",
            effectPreset: "dragon-roar",
            terrainPreset: "magma-cracks"
          },
          {
            name: "Molten Heart",
            subtitle: "Volcanic Fury",
            hpPercent: 40,
            announcement: "The wyrm's scales split with blinding magma!",
            effectPreset: "magma-burst",
            terrainPreset: "magma-cracks"
          }
        ],
        mythic: {
          enabled: true,
          triggerAtZero: true,
          name: "Ignis, Cinder Phoenix",
          subtitle: "Reborn in Eternal Flame",
          newMaxHp: 260,
          refreshLegendaryActions5e: true,
          arrivalPreset: "solar-flare",
          phases: [
            {
              name: "Supernova",
              subtitle: "Final Conflagration",
              hpPercent: 50,
              announcement: "The air ignites into a blinding inferno!",
              effectPreset: "ember-crown",
              terrainPreset: "magma-cracks"
            }
          ]
        }
      }
    })
  },
  {
    id: "tpl-lich-necromancer",
    name: "Lich / Necromancer",
    icon: "fa-skull",
    theme: "requiem",
    build: () => ({
      name: "Malakor, the Pale Archlich",
      look: {
        theme: "requiem",
        layout: "centred",
        shaderEffect: "necromantic-rise",
        effectIntensity: 1.0,
        screenShake: "medium",
        startLight: false
      },
      narrative: {
        title: "Malakor, the Pale Archlich",
        subtitle: "Warden of the Silent Ossuary",
        introQuote: "Death is merely an administrative inconvenience.",
        victoryTitle: "Phylactery Shattered",
        victorySubtitle: "The stolen souls drift toward rest.",
        defeatTitle: "Bound to the Ossuary",
        defeatSubtitle: "Your names are carved into cold bone."
      },
      effects: {
        arrivalPreset: "necromantic-rise",
        phaseDefaultPreset: "soul-harvest",
        terrainPreset: "void-corrupt",
        defeatPreset: "soul-shatter"
      },
      barAndPhases: {
        showBar: true,
        showExactHpToPlayers: false,
        showPercentage: true,
        phases: [
          {
            name: "Choir of Bone",
            subtitle: "Necrotic Tide",
            hpPercent: 65,
            announcement: "Ancient wards shatter as spectral voices rise!",
            effectPreset: "bone-shatter",
            terrainPreset: "void-corrupt"
          },
          {
            name: "Soul Harvest",
            subtitle: "Fading Light",
            hpPercent: 30,
            announcement: "Malakor drinks deep from the tether of life!",
            effectPreset: "soul-harvest",
            terrainPreset: "void-corrupt"
          }
        ],
        mythic: {
          enabled: true,
          triggerAtZero: true,
          name: "Phylactery Unbound",
          subtitle: "Vessel of Unfettered Death",
          newMaxHp: 210,
          refreshLegendaryActions5e: true,
          arrivalPreset: "spectral-wail",
          phases: []
        }
      }
    })
  },
  {
    id: "tpl-abyssal-demon",
    name: "Abyssal Demon",
    icon: "fa-fire-flame-curved",
    theme: "ember",
    build: () => ({
      name: "Vor'gath, Rift Marauder",
      look: {
        theme: "ember",
        layout: "full-bleed",
        shaderEffect: "infernal-gate",
        effectIntensity: 1.35,
        screenShake: "strong",
        startLight: false
      },
      narrative: {
        title: "Vor'gath, Rift Marauder",
        subtitle: "Butcher of the Seventh Abyss",
        introQuote: "Break your blades upon my chains!",
        victoryTitle: "Banished to the Pit",
        victorySubtitle: "The abyssal tear seals behind screaming iron.",
        defeatTitle: "Devoured by the Rift",
        defeatSubtitle: "The Seventh Abyss claims new trophies."
      },
      effects: {
        arrivalPreset: "infernal-gate",
        phaseDefaultPreset: "blood-frenzy",
        terrainPreset: "blood-pool",
        defeatPreset: "abyss-swallow"
      },
      barAndPhases: {
        showBar: true,
        showExactHpToPlayers: false,
        showPercentage: true,
        phases: [
          {
            name: "Unchained Slaughter",
            subtitle: "Crimson Rampage",
            hpPercent: 50,
            announcement: "Hellforged shackles snap — Vor'gath enters a blood frenzy!",
            effectPreset: "blood-frenzy",
            terrainPreset: "blood-pool"
          }
        ],
        mythic: {
          enabled: false,
          triggerAtZero: true,
          name: "Abyssal Ascendant",
          subtitle: "Unbroken Fury",
          newMaxHp: 250,
          refreshLegendaryActions5e: true,
          arrivalPreset: "abyssal-surge",
          phases: []
        }
      }
    })
  },
  {
    id: "tpl-eldritch-titan",
    name: "Eldritch Titan",
    icon: "fa-eye",
    theme: "prism",
    build: () => ({
      name: "Xylaroth, Choir of the Astral Sea",
      look: {
        theme: "prism",
        layout: "art-right",
        shaderEffect: "void-rift",
        effectIntensity: 1.15,
        screenShake: "medium",
        startLight: false
      },
      narrative: {
        title: "Xylaroth, Choir of the Astral Sea",
        subtitle: "Architect of Broken Horizons",
        introQuote: "Time folds where its gaze lingers.",
        victoryTitle: "Horizon Restored",
        victorySubtitle: "The fractured stars align once more.",
        defeatTitle: "Unmade in Starlight",
        defeatSubtitle: "Gravity yields to an older geometry."
      },
      effects: {
        arrivalPreset: "void-rift",
        phaseDefaultPreset: "gravity-well",
        terrainPreset: "arcane-runes",
        defeatPreset: "void-implosion"
      },
      barAndPhases: {
        showBar: true,
        showExactHpToPlayers: false,
        showPercentage: true,
        phases: [
          {
            name: "Astral Fracture",
            subtitle: "Distorted Space",
            hpPercent: 70,
            announcement: "Reality ripples along prismatic fault lines!",
            effectPreset: "astral-burst",
            terrainPreset: "arcane-runes"
          },
          {
            name: "Event Horizon",
            subtitle: "Crushing Singularity",
            hpPercent: 35,
            announcement: "A gravity well tears across the arena!",
            effectPreset: "gravity-well",
            terrainPreset: "void-corrupt"
          }
        ],
        mythic: {
          enabled: true,
          triggerAtZero: true,
          name: "Singularity Incarnate",
          subtitle: "Beyond Mortal Measure",
          newMaxHp: 300,
          refreshLegendaryActions5e: true,
          arrivalPreset: "astral-descent",
          phases: []
        }
      }
    })
  }
]);

function cloneDeep(obj) {
  if (typeof globalThis.structuredClone === "function") {
    return globalThis.structuredClone(obj);
  }
  return JSON.parse(JSON.stringify(obj));
}

function getByDotPath(obj, dotPath) {
  if (!obj || typeof dotPath !== "string") return undefined;
  return dotPath.split(".").reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);
}

function setByDotPath(obj, dotPath, value) {
  if (!obj || typeof dotPath !== "string") return;
  const parts = dotPath.split(".");
  let cursor = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i];
    if (!cursor[k] || typeof cursor[k] !== "object") cursor[k] = {};
    cursor = cursor[k];
  }
  cursor[parts[parts.length - 1]] = value;
}

function createBlankPhase(index) {
  const pct = Math.max(10, 75 - index * 20);
  return {
    id: `phase-${Date.now().toString(36)}-${index + 1}`,
    name: `Phase ${index + 1}`,
    subtitle: "",
    hpPercent: pct,
    announcement: "",
    effectPreset: "",
    terrainPreset: "",
    webmOverlay: "",
    audioTrack: ""
  };
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Foundry VTT v14 ApplicationV2 Boss Encounter Studio Editor.
 */
export class BossEncounterEditor extends BaseApp {
  static DEFAULT_OPTIONS = {
    id: "boss-encounter-editor",
    classes: ["boss-encounter-editor-app"],
    tag: "div",
    window: {
      title: "Boss Encounter Editor",
      icon: "fa-solid fa-crown",
      resizable: true
    },
    position: {
      width: 1180,
      height: 780
    },
    actions: {
      selectEncounter: BossEncounterEditor.#onSelectEncounter,
      createEncounter: BossEncounterEditor.#onCreateEncounter,
      duplicateEncounter: BossEncounterEditor.#onDuplicateEncounter,
      deleteEncounter: BossEncounterEditor.#onDeleteEncounter,
      createFromTemplate: BossEncounterEditor.#onCreateFromTemplate,
      quickTheme: BossEncounterEditor.#onQuickTheme,
      selectTheme: BossEncounterEditor.#onSelectTheme,
      selectLayout: BossEncounterEditor.#onSelectLayout,
      exportVisualProfile: BossEncounterEditor.#onExportVisualProfile,
      importVisualProfile: BossEncounterEditor.#onImportVisualProfile,
      switchTab: BossEncounterEditor.#onSwitchTab,
      applyBossProfile: BossEncounterEditor.#onApplyBossProfile,
      saveEncounter: BossEncounterEditor.#onSaveEncounter,
      previewEncounter: BossEncounterEditor.#onPreviewEncounter,
      publishEncounter: BossEncounterEditor.#onPublishEncounter,
      launchWithPlacement: BossEncounterEditor.#onLaunchWithPlacement,
      openGmPanel: BossEncounterEditor.#onOpenGmPanel,
      importJson: BossEncounterEditor.#onImportJson,
      exportJson: BossEncounterEditor.#onExportJson,
      configureHpPath: BossEncounterEditor.#onConfigureHpPath,
      openModuleSettings: BossEncounterEditor.#onOpenModuleSettings,
      stopAllAudio: BossEncounterEditor.#onStopAllAudio,
      pickFile: BossEncounterEditor.#onPickFile,
      pickPhaseFile: BossEncounterEditor.#onPickPhaseFile,
      pickMythicPhaseFile: BossEncounterEditor.#onPickMythicPhaseFile,
      pickMythicActor: BossEncounterEditor.#onPickMythicActor,
      testEffect: BossEncounterEditor.#onTestEffect,
      testSfx: BossEncounterEditor.#onTestSfx,
      createTriggerMacro: BossEncounterEditor.#onCreateTriggerMacro,
      clearTerrain: BossEncounterEditor.#onClearTerrain,
      checkMedia: BossEncounterEditor.#onCheckMedia,
      syncSelectedNpcTokens: BossEncounterEditor.#onSyncSelectedNpcTokens,
      addReinforcementGroup: BossEncounterEditor.#onAddReinforcementGroup,
      removeReinforcementGroup: BossEncounterEditor.#onRemoveReinforcementGroup,
      bindReinforcementTokens: BossEncounterEditor.#onBindReinforcementTokens,
      addPhase: BossEncounterEditor.#onAddPhase,
      removePhase: BossEncounterEditor.#onRemovePhase,
      movePhaseUp: BossEncounterEditor.#onMovePhaseUp,
      movePhaseDown: BossEncounterEditor.#onMovePhaseDown,
      addMythicPhase: BossEncounterEditor.#onAddMythicPhase,
      removeMythicPhase: BossEncounterEditor.#onRemoveMythicPhase,
      moveMythicPhaseUp: BossEncounterEditor.#onMoveMythicPhaseUp,
      moveMythicPhaseDown: BossEncounterEditor.#onMoveMythicPhaseDown
    }
  };

  static PARTS = {
    main: {
      template: EDITOR_TEMPLATE_PATH,
      templates: Object.values(EDITOR_PARTIAL_PATHS),
      scrollable: [
        ".boss-encounter-nav",
        ".boss-encounter-editor-scroll",
        ".boss-encounter-summary-scroll"
      ]
    }
  };

  #searchQuery = "";
  #dirty = false;
  #keydownHandler = null;

  constructor(options = {}) {
    super(options);
    this._manager = options.manager ?? null;
    this.selectedEncounterId = options.encounterId ?? null;
    this.workingCopy = null;
    this.activeTab = "look";
    this.mediaChecks = [];
    this._partialsLoaded = false;
  }

  get manager() {
    return this._manager ?? globalThis.game?.modules?.get(MODULE_ID)?.api?.manager ?? null;
  }

  get fxEngine() {
    return (
      this.manager?.fx ??
      this.manager?.fxEngine ??
      globalThis.game?.modules?.get(MODULE_ID)?.api?.fxEngine ??
      null
    );
  }

  get overlays() {
    return (
      this.manager?.overlays ??
      this.manager?.overlayController ??
      globalThis.game?.modules?.get(MODULE_ID)?.api?.overlays ??
      null
    );
  }

  async _preFirstRender(context, options) {
    if (super._preFirstRender) {
      await super._preFirstRender(context, options);
    }
    await this.#ensurePartialsLoaded();
  }

  async #ensurePartialsLoaded() {
    if (this._partialsLoaded) return;
    const loader =
      globalThis.foundry?.applications?.handlebars?.loadTemplates ??
      globalThis.loadTemplates;
    if (typeof loader === "function") {
      await loader(Object.values(EDITOR_PARTIAL_PATHS));
    }
    this._partialsLoaded = true;
  }

  #notify(level, message) {
    const notifier = globalThis.ui?.notifications;
    if (notifier && typeof notifier[level] === "function") {
      notifier[level](message);
    }
  }

  #getStoredEncounters() {
    if (typeof this.manager?.listEncounters === "function") {
      return this.manager.listEncounters();
    }
    if (typeof this.manager?.getEncounters === "function") {
      const res = this.manager.getEncounters();
      return Array.isArray(res) ? res : Object.values(res || {});
    }
    const store = globalThis.game?.settings?.get(MODULE_ID, SETTINGS_KEYS.ENCOUNTERS) || {};
    return Object.values(store);
  }

  async #persistEncounter(encounter) {
    const normalized = normalizeEncounter(encounter);
    if (typeof this.manager?.saveEncounter === "function") {
      const saved = await this.manager.saveEncounter(normalized);
      return saved ? normalizeEncounter(saved) : normalized;
    }
    const store = cloneDeep(
      globalThis.game?.settings?.get(MODULE_ID, SETTINGS_KEYS.ENCOUNTERS) || {}
    );
    store[normalized.id] = normalized;
    await globalThis.game?.settings?.set(MODULE_ID, SETTINGS_KEYS.ENCOUNTERS, store);
    return normalized;
  }

  async #removeEncounterById(id) {
    if (typeof this.manager?.deleteEncounter === "function") {
      await this.manager.deleteEncounter(id);
      return;
    }
    const store = cloneDeep(
      globalThis.game?.settings?.get(MODULE_ID, SETTINGS_KEYS.ENCOUNTERS) || {}
    );
    delete store[id];
    await globalThis.game?.settings?.set(MODULE_ID, SETTINGS_KEYS.ENCOUNTERS, store);
  }

  #ensureWorkingCopy(encounters) {
    if (!this.selectedEncounterId && encounters.length > 0) {
      this.selectedEncounterId = encounters[0].id;
    }
    if (this.workingCopy && this.workingCopy.id === this.selectedEncounterId) {
      return this.workingCopy;
    }
    const match = encounters.find((enc) => enc.id === this.selectedEncounterId);
    this.workingCopy = match ? cloneDeep(normalizeEncounter(match)) : null;
    this.mediaChecks = [];
    return this.workingCopy;
  }

  #buildSelectOptions(items, selectedId) {
    return (items || []).map((item) => ({
      ...item,
      selected: item.id === selectedId
    }));
  }

  #buildWeatherOptions(selectedWeather = "") {
    const fallback = [
      { id: "rain", label: "Rain" },
      { id: "snow", label: "Snow" },
      { id: "fog", label: "Fog" },
      { id: "leaves", label: "Autumn Leaves" },
      { id: "cinders", label: "Cinders" }
    ];
    const configured = Object.entries(globalThis.CONFIG?.weatherEffects ?? {}).map(([id, cfg]) => ({
      id,
      label: t(cfg?.label || id, cfg?.label || id)
    }));
    const list = configured.length > 0 ? configured : fallback;
    const current = typeof selectedWeather === "string" ? selectedWeather : "";
    if (current && !list.some((opt) => opt.id === current)) {
      list.push({ id: current, label: current });
    }
    return list.map((opt) => ({
      ...opt,
      selected: opt.id === current
    }));
  }

  #getSceneTokensContext(encounter) {
    const tokens = globalThis.canvas?.tokens?.placeables || [];
    const selectedSet = new Set(encounter?.combat?.selectedMonsterTokenIds || []);
    const npcs = [];
    const hidden = [];

    for (const token of tokens) {
      const doc = token.document || token;
      const actor = token.actor;
      const isPlayer = Boolean(actor?.hasPlayerOwner);
      const item = {
        id: doc.id,
        name: doc.name || actor?.name || doc.id,
        img: doc.texture?.src || actor?.img || "icons/svg/mystery-man.svg",
        hidden: Boolean(doc.hidden),
        selected: selectedSet.has(doc.id)
      };
      if (!isPlayer) npcs.push(item);
      if (doc.hidden) hidden.push(item);
    }
    return { npcs, hidden };
  }

  #buildBossPickerContext(encounter) {
    const adapter = this.manager?.adapter ?? new SystemAdapter();
    const customHpPath = globalThis.game?.settings?.get(MODULE_ID, SETTINGS_KEYS.CUSTOM_HP_PATH) || "";
    const sceneTokens = globalThis.canvas?.tokens?.placeables || [];
    const worldActors = Array.from(globalThis.game?.actors?.values?.() || []);

    const sceneBossOptions = [];
    for (const tok of sceneTokens) {
      if (tok.actor?.hasPlayerOwner) continue;
      const doc = tok.document || tok;
      const hp = tok.actor ? adapter.getActorHp(tok.actor, customHpPath) : null;
      const hpLabel = hp && hp.max > 0 ? ` (${hp.value}/${hp.max} PV)` : "";
      sceneBossOptions.push({
        value: `token:${doc.id}`,
        label: `${doc.name || tok.actor?.name || doc.id}${hpLabel}`,
        selected: Boolean(encounter?.bossTokenId && encounter.bossTokenId === doc.id)
      });
    }

    const worldActorOptions = [];
    for (const actor of worldActors) {
      if (actor.hasPlayerOwner) continue;
      const hp = adapter.getActorHp(actor, customHpPath);
      const hpLabel = hp && hp.max > 0 ? ` (${hp.value}/${hp.max} PV)` : "";
      worldActorOptions.push({
        value: `actor:${actor.uuid}`,
        label: `${actor.name || actor.id}${hpLabel}`,
        selected: Boolean(!encounter?.bossTokenId && encounter?.bossActorUuid === actor.uuid)
      });
    }

    let linkedActor = null;
    let linkedToken = null;
    if (encounter?.bossTokenId && globalThis.canvas?.tokens?.get) {
      linkedToken = globalThis.canvas.tokens.get(encounter.bossTokenId) ?? null;
      linkedActor = linkedToken?.actor ?? null;
    }
    if (!linkedActor && encounter?.bossActorUuid) {
      linkedActor = globalThis.fromUuidSync?.(encounter.bossActorUuid) ?? null;
      if (!linkedActor && globalThis.game?.actors?.get) {
        linkedActor = globalThis.game.actors.get(encounter.bossActorUuid.split(".").pop()) ?? null;
      }
    }

    const linked = Boolean(encounter?.bossTokenId || encounter?.bossActorUuid);
    const hp = linkedActor ? adapter.getActorHp(linkedActor, customHpPath) : null;
    const linkedBossPreview = {
      linked,
      name: linkedToken?.name || linkedActor?.name || encounter?.narrative?.title || "Nenhum Chefão vinculado",
      img:
        linkedToken?.document?.texture?.src ||
        linkedActor?.img ||
        encounter?.look?.artPath ||
        "icons/svg/skull.svg",
      hpText: hp && hp.max > 0 ? `${hp.value} / ${hp.max} PV` : linked ? "Ator vinculado" : "Selecione um token ou ator NPC",
      onScene: Boolean(linkedToken)
    };

    return {
      sceneBossOptions,
      worldActorOptions,
      linkedBossPreview
    };
  }

  #buildSummary(encounter, sceneTokens) {
    if (!encounter) {
      return {
        sceneName: "—",
        bossName: "—",
        phasesCount: 0,
        audioCount: 0,
        sceneAndBossLinked: false
      };
    }
    const scene = globalThis.game?.scenes?.get(encounter.sceneId);
    const sceneName = scene?.name || (encounter.sceneId ? encounter.sceneId : "Unlinked");

    let bossName = "Unlinked";
    if (encounter.bossTokenId && globalThis.canvas?.tokens) {
      const tok = globalThis.canvas.tokens.get(encounter.bossTokenId);
      if (tok) bossName = tok.name || tok.actor?.name || encounter.bossTokenId;
    }
    if (bossName === "Unlinked" && encounter.bossActorUuid) {
      const fromSync = globalThis.fromUuidSync?.(encounter.bossActorUuid);
      bossName = fromSync?.name || encounter.bossActorUuid;
    }

    const audioFields = [
      encounter.audio?.introTrack,
      encounter.audio?.combatTrack,
      encounter.audio?.phaseTrack,
      encounter.audio?.mythicTrack,
      encounter.audio?.victoryTrack
    ];
    const audioCount = audioFields.filter((v) => typeof v === "string" && v.trim().length > 0).length;

    return {
      sceneName,
      bossName,
      phasesCount: encounter.barAndPhases?.phases?.length || 0,
      audioCount,
      sceneAndBossLinked: Boolean(
        encounter.sceneId && (encounter.bossActorUuid || encounter.bossTokenId)
      ),
      hiddenTokenCount: sceneTokens.hidden.length
    };
  }

  async _prepareContext(_options) {
    const rawEncounters = this.#getStoredEncounters();
    const encounters = rawEncounters.map((enc) => {
      const norm = normalizeEncounter(enc);
      return {
        ...norm,
        isSelected: norm.id === this.selectedEncounterId
      };
    });

    const encounter = this.#ensureWorkingCopy(encounters);
    const hasEncounter = Boolean(encounter);
    const sceneTokens = this.#getSceneTokensContext(encounter);
    const bossPicker = this.#buildBossPickerContext(encounter);

    const activeTabMap = WORKFLOW_TABS.reduce((acc, tab) => {
      acc[tab.id] = tab.id === this.activeTab;
      return acc;
    }, {});

    const allLookShaders = [
      ...(FX_CATALOG?.arrivals || []),
      ...(FX_CATALOG?.phases || [])
    ];

    const customHpPath = globalThis.game?.settings?.get(MODULE_ID, SETTINGS_KEYS.CUSTOM_HP_PATH) || "";
    const systemId = globalThis.game?.system?.id || "generic";

    const phasesList = (encounter?.barAndPhases?.phases || []).map((phase, index, arr) => ({
      ...phase,
      index,
      displayIndex: index + 1,
      isFirst: index === 0,
      isLast: index === arr.length - 1,
      phaseShaderOptions: this.#buildSelectOptions(FX_CATALOG?.phases, phase.effectPreset),
      terrainOptions: this.#buildSelectOptions(FX_CATALOG?.terrains, phase.terrainPreset),
      weatherOptions: this.#buildWeatherOptions(phase.weather)
    }));

    const mythicPhasesList = (encounter?.barAndPhases?.mythic?.phases || []).map((phase, index, arr) => ({
      ...phase,
      index,
      displayIndex: index + 1,
      isFirst: index === 0,
      isLast: index === arr.length - 1,
      phaseShaderOptions: this.#buildSelectOptions(FX_CATALOG?.phases, phase.effectPreset),
      terrainOptions: this.#buildSelectOptions(FX_CATALOG?.terrains, phase.terrainPreset),
      weatherOptions: this.#buildWeatherOptions(phase.weather)
    }));

    const reinforcementGroups = (encounter?.combat?.reinforcements || []).map((group, index) => {
      const boundSet = new Set(group.tokenIds || []);
      return {
        ...group,
        index,
        tokenSummary: group.tokenIds?.length ? group.tokenIds.join(", ") : "None bound",
        availableHidden: sceneTokens.hidden.map((tok) => ({
          ...tok,
          bound: boundSet.has(tok.id)
        }))
      };
    });

    const validation = encounter
      ? validateEncounter(encounter)
      : { valid: false, errors: [], warnings: [] };

    return {
      encounters,
      hasEncounter,
      encounter,
      tabs: WORKFLOW_TABS.map((tab) => ({
        ...tab,
        label: t(`BOSS_ENCOUNTER.Editor.Tabs.${tab.id.charAt(0).toUpperCase() + tab.id.slice(1)}`, tab.label),
        isActive: tab.id === this.activeTab
      })),
      activeTab: this.activeTab,
      activeTabMap,
      templates: STARTER_TEMPLATES,
      themes: THEMES.map((id) => ({
        id,
        label: t(`BOSS_ENCOUNTER.Themes.${id}`, THEME_META[id]?.label || id),
        description: t(`BOSS_ENCOUNTER.Themes.${id}Desc`, THEME_META[id]?.description || ""),
        isActive: encounter?.look?.theme === id
      })),
      layouts: LAYOUTS.map((id) => ({
        id,
        label: t(`BOSS_ENCOUNTER.Layouts.${id}`, LAYOUT_META[id]?.label || id),
        description: t(`BOSS_ENCOUNTER.Layouts.${id}Desc`, LAYOUT_META[id]?.description || ""),
        isActive: encounter?.look?.layout === id
      })),
      shakeLevels: SHAKE_LEVELS.map((id) => ({
        id,
        label: t(`BOSS_ENCOUNTER.ShakeLevels.${id}`, id.charAt(0).toUpperCase() + id.slice(1)),
        selected: encounter?.look?.screenShake === id
      })),
      initiativeModes: INITIATIVE_MODES.map((id) => ({
        id,
        label: t(`BOSS_ENCOUNTER.InitiativeModes.${id}`, INITIATIVE_META[id] || id),
        selected: encounter?.combat?.initiativeMode === id
      })),
      placementModes: PLACEMENT_MODES.map((id) => ({
        id,
        label: t(`BOSS_ENCOUNTER.PlacementModes.${id}`, PLACEMENT_META[id] || id),
        selected: (encounter?.timing?.placementMode || "if-missing") === id
      })),
      lookShaderOptions: this.#buildSelectOptions(allLookShaders, encounter?.look?.shaderEffect),
      fxOptions: {
        arrivals: this.#buildSelectOptions(FX_CATALOG?.arrivals, encounter?.effects?.arrivalPreset),
        phases: this.#buildSelectOptions(FX_CATALOG?.phases, encounter?.effects?.phaseDefaultPreset),
        terrains: this.#buildSelectOptions(FX_CATALOG?.terrains, encounter?.effects?.terrainPreset),
        defeats: this.#buildSelectOptions(FX_CATALOG?.defeats, encounter?.effects?.defeatPreset)
      },
      mythicArrivalOptions: this.#buildSelectOptions(
        FX_CATALOG?.arrivals,
        encounter?.barAndPhases?.mythic?.arrivalPreset
      ),
      weatherOptions: this.#buildWeatherOptions(encounter?.effects?.weather),
      mythicWeatherOptions: this.#buildWeatherOptions(encounter?.barAndPhases?.mythic?.weather),
      lairEffectOptions: this.#buildSelectOptions(
        FX_CATALOG?.phases,
        encounter?.legendary?.lairEffectPreset
      ),
      phasesList,
      canAddPhase: phasesList.length < MAX_PHASES,
      mythicPhasesList,
      canAddMythicPhase: mythicPhasesList.length < MAX_PHASES,
      sceneTokens,
      sceneRegions: Array.from(globalThis.canvas?.scene?.regions?.values?.() || []).map((r) => ({
        id: r.id,
        name: r.name || r.id,
        selected: encounter?.triggers?.sceneRegionId === r.id
      })),
      bossPicker,
      reinforcementGroups,
      summary: this.#buildSummary(encounter, sceneTokens),
      validation,
      mediaChecks: this.mediaChecks,
      searchQuery: this.#searchQuery,
      isDirty: this.#dirty,
      systemInfo: {
        id: systemId,
        customHpPath,
        customHpPathLabel: customHpPath || t("BOSS_ENCOUNTER.Editor.AutoDetected", "Auto-detected")
      }
    };
  }

  _onRender(context, options) {
    if (super._onRender) {
      super._onRender(context, options);
    }
    const root = this.element;
    if (!root) return;

    // Bind scalar fields (`data-bind="dot.path"`)
    for (const el of root.querySelectorAll("[data-bind]")) {
      const eventName =
        el.type === "checkbox" || el.tagName === "SELECT" ? "change" : "input";
      el.addEventListener(eventName, (ev) => this.#onBoundFieldChange(ev));
    }

    // Bind phase fields
    for (const el of root.querySelectorAll("[data-phase-index][data-phase-field]")) {
      const eventName = el.tagName === "SELECT" ? "change" : "input";
      el.addEventListener(eventName, (ev) => this.#onPhaseFieldChange(ev, false));
    }

    // Bind mythic phase fields
    for (const el of root.querySelectorAll("[data-mythic-phase-index][data-phase-field]")) {
      const eventName = el.tagName === "SELECT" ? "change" : "input";
      el.addEventListener(eventName, (ev) => this.#onPhaseFieldChange(ev, true));
    }

    // Bind reinforcement group name inputs
    for (const el of root.querySelectorAll("[data-reinforcement-index][data-reinforcement-field]")) {
      el.addEventListener("input", (ev) => {
        if (!this.workingCopy) return;
        const idx = Number(ev.currentTarget.dataset.reinforcementIndex);
        const field = ev.currentTarget.dataset.reinforcementField;
        const group = this.workingCopy.combat.reinforcements[idx];
        if (group && field) {
          group[field] = ev.currentTarget.value;
          this.#markDirty();
        }
      });
    }

    // Bind NPC token checkboxes
    for (const el of root.querySelectorAll('[data-action="toggleNpcToken"]')) {
      el.addEventListener("change", (ev) => {
        if (!this.workingCopy) return;
        const tokenId = ev.currentTarget.dataset.tokenId;
        const ids = new Set(this.workingCopy.combat.selectedMonsterTokenIds || []);
        if (ev.currentTarget.checked) ids.add(tokenId);
        else ids.delete(tokenId);
        this.workingCopy.combat.selectedMonsterTokenIds = [...ids];
        this.#markDirty();
      });
    }

    // Bind Boss target selector dropdown
    const bossSelect = root.querySelector('[data-action="selectBossTarget"]');
    if (bossSelect) {
      bossSelect.addEventListener("change", (ev) => {
        void this.#onBossTargetSelectChange(ev.currentTarget.value);
      });
    }

    // Library search input (live DOM filter without re-rendering)
    const searchInput = root.querySelector("[data-library-search]");
    if (searchInput) {
      searchInput.addEventListener("input", (ev) => {
        this.#searchQuery = ev.currentTarget.value || "";
        this.#applyLibraryFilter();
      });
    }
    this.#applyLibraryFilter();

    // Support drag-and-drop of an NPC Actor onto the Studio (highlights Boss link card)
    const bossBar = root.querySelector(".boss-encounter-boss-bar");
    const dropSurface = root.querySelector("[data-editor-shell]") ?? root;
    if (dropSurface) {
      let dragDepth = 0;
      const setDragOver = (active) => {
        bossBar?.classList.toggle("is-dragover", active);
      };
      dropSurface.addEventListener("dragenter", (ev) => {
        ev.preventDefault();
        dragDepth += 1;
        setDragOver(true);
      });
      dropSurface.addEventListener("dragover", (ev) => {
        ev.preventDefault();
        setDragOver(true);
      });
      dropSurface.addEventListener("dragleave", () => {
        dragDepth = Math.max(0, dragDepth - 1);
        if (dragDepth === 0) setDragOver(false);
      });
      dropSurface.addEventListener("drop", (ev) => {
        ev.preventDefault();
        dragDepth = 0;
        setDragOver(false);
        void this.#onDropBossActor(ev);
      });
    }

    // Bind reinforcement token checkboxes
    for (const el of root.querySelectorAll('[data-action="toggleReinforcementToken"]')) {
      el.addEventListener("change", (ev) => {
        if (!this.workingCopy) return;
        const idx = Number(ev.currentTarget.dataset.index);
        const tokenId = ev.currentTarget.dataset.tokenId;
        const group = this.workingCopy.combat.reinforcements[idx];
        if (!group) return;
        const ids = new Set(group.tokenIds || []);
        if (ev.currentTarget.checked) ids.add(tokenId);
        else ids.delete(tokenId);
        group.tokenIds = [...ids];
        this.#markDirty();
      });
    }

    // Ctrl+S / Cmd+S shortcut to save active draft
    if (this.#keydownHandler) {
      root.removeEventListener("keydown", this.#keydownHandler);
    }
    this.#keydownHandler = (ev) => {
      if ((ev.ctrlKey || ev.metaKey) && String(ev.key || "").toLowerCase() === "s") {
        if (!this.workingCopy) return;
        ev.preventDefault();
        ev.stopPropagation();
        void BossEncounterEditor.#onSaveEncounter.call(this);
      }
    };
    root.addEventListener("keydown", this.#keydownHandler);
    this.#syncDirtyIndicator();
  }

  async _onClose(options) {
    if (this.#keydownHandler && this.element) {
      this.element.removeEventListener("keydown", this.#keydownHandler);
      this.#keydownHandler = null;
    }
    if (super._onClose) {
      await super._onClose(options);
    }
  }

  #onBoundFieldChange(event) {
    if (!this.workingCopy) return;
    const el = event.currentTarget;
    const path = el.dataset.bind;
    if (!path) return;

    let value;
    if (el.type === "checkbox") {
      value = Boolean(el.checked);
    } else if (el.dataset.type === "optional-unit" || path.endsWith("darknessLevel")) {
      const raw = String(el.value ?? "").trim();
      if (raw === "") {
        value = null;
      } else {
        const parsed = Number(raw);
        value = Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : null;
      }
    } else if (el.dataset.type === "number" || el.type === "number" || el.type === "range") {
      const parsed = Number(el.value);
      value = Number.isFinite(parsed) ? parsed : 0;
    } else {
      value = el.value;
    }

    setByDotPath(this.workingCopy, path, value);
    this.#markDirty();

    // Update range display badges
    const rangeOut = this.element?.querySelector(`[data-range-display="${path}"]`);
    if (rangeOut) rangeOut.textContent = String(value);

    // Update mini preview live without blowing away input focus
    this.#updateMiniPreview();
  }

  #markDirty() {
    this.#dirty = true;
    this.#syncDirtyIndicator();
  }

  #clearDirty() {
    this.#dirty = false;
    this.#syncDirtyIndicator();
  }

  #syncDirtyIndicator() {
    const root = this.element;
    if (!root) return;
    const badge = root.querySelector("[data-dirty-badge]");
    if (badge) badge.classList.toggle("is-visible", Boolean(this.#dirty));
    const saveBtn = root.querySelector('[data-action="saveEncounter"]');
    if (saveBtn) saveBtn.classList.toggle("is-dirty", Boolean(this.#dirty));
  }

  #applyLibraryFilter() {
    const root = this.element;
    if (!root) return;
    const query = String(this.#searchQuery || "").trim().toLowerCase();
    for (const item of root.querySelectorAll(".boss-encounter-enc-item")) {
      const nameText = (item.querySelector(".boss-encounter-enc-name")?.textContent || "").toLowerCase();
      const idText = (item.dataset.encounterId || "").toLowerCase();
      const matches = !query || nameText.includes(query) || idText.includes(query);
      item.classList.toggle("is-hidden-by-search", !matches);
    }
  }

  #syncShellThemeClass() {
    const root = this.element;
    const theme = this.workingCopy?.look?.theme;
    if (!root || !theme) return;
    const shell = root.querySelector("[data-editor-shell]");
    if (shell) {
      for (const t of THEMES) shell.classList.remove(`boss-encounter-theme-${t}`);
      shell.classList.add(`boss-encounter-theme-${theme}`);
    }
  }

  #onPhaseFieldChange(event, isMythic) {
    if (!this.workingCopy) return;
    const el = event.currentTarget;
    const idx = Number(isMythic ? el.dataset.mythicPhaseIndex : el.dataset.phaseIndex);
    const field = el.dataset.phaseField;
    const list = isMythic
      ? this.workingCopy.barAndPhases.mythic.phases
      : this.workingCopy.barAndPhases.phases;
    const phase = list?.[idx];
    if (!phase || !field) return;

    if (el.dataset.type === "number" || el.type === "number") {
      const parsed = Number(el.value);
      phase[field] = Number.isFinite(parsed) ? Math.min(100, Math.max(0, parsed)) : 50;
    } else {
      phase[field] = el.value;
    }
    this.#markDirty();
  }

  #updateMiniPreview() {
    const root = this.element;
    const enc = this.workingCopy;
    if (!root || !enc) return;

    const card = root.querySelector("[data-preview-card]");
    if (card) {
      for (const t of THEMES) card.classList.remove(`boss-encounter-theme-${t}`);
      card.classList.add(`boss-encounter-theme-${enc.look.theme}`);
      card.classList.toggle("is-light", Boolean(enc.look.startLight));
      card.dataset.layout = enc.look.layout;
    }

    const bg = root.querySelector("[data-preview-bg]");
    if (bg) {
      bg.style.backgroundImage = enc.look.backgroundPath
        ? `url('${enc.look.backgroundPath}')`
        : "";
    }

    const art = root.querySelector("[data-preview-art]");
    if (art) {
      art.src = enc.look.artPath || "icons/svg/skull.svg";
    }

    const titleEl = root.querySelector("[data-preview-title]");
    if (titleEl) {
      titleEl.textContent = enc.narrative.title || enc.name || "Boss Encounter";
    }

    const subEl = root.querySelector("[data-preview-subtitle]");
    if (subEl) {
      subEl.textContent = enc.narrative.subtitle || "Harbinger of Ash";
    }

    const quoteEl = root.querySelector("[data-preview-quote]");
    if (quoteEl) {
      quoteEl.textContent = enc.narrative.introQuote ? `"${enc.narrative.introQuote}"` : "";
    }
  }

  #openFilePicker(type, current, onSelect) {
    const FP = globalThis.foundry?.applications?.apps?.FilePicker?.implementation;
    if (!FP) {
      this.#notify("warn", "FilePicker is unavailable outside Foundry VTT.");
      return;
    }
    const picker = new FP({
      type: type === "video" ? "imagevideo" : type || "any",
      current: current || "",
      callback: (path) => onSelect(path)
    });
    picker.render(true);
  }

  async #bindBossFromActorAndToken({ actor = null, token = null } = {}) {
    if (!this.workingCopy) return;
    if (actor?.hasPlayerOwner) {
      this.#notify("warn", "Apenas tokens ou atores NPC podem ser vinculados como Chefão.");
      return;
    }

    const sceneId = token?.scene?.id || token?.document?.parent?.id || globalThis.canvas?.scene?.id || "";
    if (sceneId) this.workingCopy.sceneId = sceneId;
    this.workingCopy.bossTokenId = token?.id || "";
    this.workingCopy.bossActorUuid = actor?.uuid || token?.actor?.uuid || "";

    const bossTitle = actor?.name || token?.name || this.workingCopy.name;
    if (
      !this.workingCopy.name ||
      this.workingCopy.name === "New Boss Encounter" ||
      this.workingCopy.name === "Novo Chefão"
    ) {
      this.workingCopy.name = bossTitle;
    }
    if (!this.workingCopy.narrative.title) {
      this.workingCopy.narrative.title = bossTitle;
    }
    if (!this.workingCopy.look.artPath) {
      this.workingCopy.look.artPath =
        actor?.img || token?.document?.texture?.src || "";
    }

    this.#markDirty();
    this.#notify("info", `Chefão vinculado: "${bossTitle}".`);
    await this.render({ force: true });
  }

  async #onBossTargetSelectChange(rawValue) {
    if (!this.workingCopy || !rawValue) return;
    if (rawValue.startsWith("token:")) {
      const tokenId = rawValue.slice("token:".length);
      const token = globalThis.canvas?.tokens?.get?.(tokenId) ?? null;
      if (!token) return;
      await this.#bindBossFromActorAndToken({ actor: token.actor ?? null, token });
      return;
    }
    if (rawValue.startsWith("actor:")) {
      const actorUuid = rawValue.slice("actor:".length);
      let actor = null;
      if (typeof globalThis.fromUuid === "function") {
        try {
          actor = await globalThis.fromUuid(actorUuid);
        } catch {
          actor = null;
        }
      }
      if (!actor && globalThis.game?.actors?.get) {
        actor = globalThis.game.actors.get(actorUuid.split(".").pop()) ?? null;
      }
      if (!actor) return;
      const matchingToken =
        (globalThis.canvas?.tokens?.placeables ?? []).find(
          (t) => t.actor?.uuid === actor.uuid || t.actor?.id === actor.id
        ) ?? null;
      await this.#bindBossFromActorAndToken({ actor, token: matchingToken });
    }
  }

  async #onDropBossActor(event) {
    if (!this.workingCopy) return;
    try {
      const TextEditorImpl =
        globalThis.foundry?.applications?.ux?.TextEditor?.implementation ??
        globalThis.TextEditor;
      let data = null;
      if (typeof TextEditorImpl?.getDragEventData === "function") {
        data = TextEditorImpl.getDragEventData(event);
      } else {
        const raw = event.dataTransfer?.getData("text/plain");
        if (raw) data = JSON.parse(raw);
      }
      if (!data || data.type !== "Actor" || !data.uuid) {
        this.#notify("warn", "Arraste um Ator NPC (da aba de Atores) para vincular como Chefão.");
        return;
      }
      const actor = typeof globalThis.fromUuid === "function" ? await globalThis.fromUuid(data.uuid) : null;
      if (!actor) return;
      const matchingToken =
        (globalThis.canvas?.tokens?.placeables ?? []).find(
          (t) => t.actor?.uuid === actor.uuid || t.actor?.id === actor.id
        ) ?? null;
      await this.#bindBossFromActorAndToken({ actor, token: matchingToken });
    } catch (err) {
      console.error("[boss-encounter] Drop actor failed:", err);
      this.#notify("error", err.message || "Falha ao vincular ator arrastado.");
    }
  }

  /* ========================================================================
     ApplicationV2 Action Handlers
     ======================================================================== */

  static async #onSelectEncounter(_event, target) {
    const id = target.dataset.id;
    if (!id || id === this.selectedEncounterId) return;
    this.selectedEncounterId = id;
    this.workingCopy = null;
    this.mediaChecks = [];
    this.#clearDirty();
    await this.render({ force: true });
  }

  static async #onCreateEncounter() {
    try {
      const defaultTheme =
        globalThis.game?.settings?.get(MODULE_ID, SETTINGS_KEYS.DEFAULT_THEME) || "ember";
      const controlled = globalThis.canvas?.tokens?.controlled ?? [];
      const selectedNpc =
        controlled.length === 1 && !controlled[0]?.actor?.hasPlayerOwner
          ? controlled[0]
          : null;

      const bossTitle = selectedNpc?.actor?.name || selectedNpc?.name || "";
      const fresh = createDefaultEncounter({
        name: bossTitle || "Novo Chefão",
        sceneId: globalThis.canvas?.scene?.id || "",
        bossTokenId: selectedNpc?.id || "",
        bossActorUuid: selectedNpc?.actor?.uuid || "",
        look: {
          theme: defaultTheme,
          artPath: selectedNpc?.actor?.img || selectedNpc?.document?.texture?.src || ""
        },
        narrative: {
          title: bossTitle
        }
      });
      const saved = await this.#persistEncounter(fresh);
      this.selectedEncounterId = saved.id;
      this.workingCopy = cloneDeep(saved);
      this.activeTab = "look";
      this.#clearDirty();
      this.#notify(
        "info",
        selectedNpc
          ? `Chefão "${saved.name}" cadastrado e vinculado ao token selecionado.`
          : `Chefão "${saved.name}" cadastrado. Vincule um token ou ator NPC abaixo.`
      );
      await this.render({ force: true });
    } catch (err) {
      console.error("[boss-encounter] Create encounter failed:", err);
      this.#notify("error", err.message || "Erro ao cadastrar Chefão.");
    }
  }

  static async #onDuplicateEncounter(_event, target) {
    const id = target.dataset.id;
    const source = this.#getStoredEncounters().find((e) => e.id === id);
    if (!source) return;
    const copy = createDefaultEncounter({
      ...cloneDeep(source),
      id: undefined,
      name: `${source.name} (Copy)`,
      published: false
    });
    const saved = await this.#persistEncounter(copy);
    this.selectedEncounterId = saved.id;
    this.workingCopy = cloneDeep(saved);
    this.#clearDirty();
    await this.render({ force: true });
  }

  static async #onDeleteEncounter(_event, target) {
    const id = target.dataset.id;
    if (!id) return;
    const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
    let confirmed = true;
    if (DialogV2?.confirm) {
      confirmed = await DialogV2.confirm({
        window: { title: "Delete Boss Encounter" },
        content: "<p>Delete this boss encounter permanently?</p>"
      });
    }
    if (!confirmed) return;

    await this.#removeEncounterById(id);
    if (this.selectedEncounterId === id) {
      this.selectedEncounterId = null;
      this.workingCopy = null;
      this.#clearDirty();
    }
    await this.render({ force: true });
  }

  static async #onCreateFromTemplate(_event, target) {
    try {
      const tplId = target.dataset.templateId;
      const tpl = STARTER_TEMPLATES.find((t) => t.id === tplId);
      if (!tpl) return;
      const controlled = globalThis.canvas?.tokens?.controlled ?? [];
      const selectedNpc =
        controlled.length === 1 && !controlled[0]?.actor?.hasPlayerOwner
          ? controlled[0]
          : null;

      const tplData = tpl.build();
      const encounter = createDefaultEncounter({
        ...tplData,
        sceneId: globalThis.canvas?.scene?.id || "",
        bossTokenId: selectedNpc?.id || "",
        bossActorUuid: selectedNpc?.actor?.uuid || "",
        look: {
          ...tplData.look,
          artPath:
            tplData.look?.artPath ||
            selectedNpc?.actor?.img ||
            selectedNpc?.document?.texture?.src ||
            ""
        }
      });
      const saved = await this.#persistEncounter(encounter);
      this.selectedEncounterId = saved.id;
      this.workingCopy = cloneDeep(saved);
      this.activeTab = "look";
      this.#clearDirty();
      this.#notify("info", `Chefão criado a partir do modelo "${tpl.name}".`);
      await this.render({ force: true });
    } catch (err) {
      console.error("[boss-encounter] Create from template failed:", err);
      this.#notify("error", err.message || "Erro ao criar Chefão a partir do modelo.");
    }
  }

  static async #onQuickTheme(_event, target) {
    const theme = target.dataset.theme;
    if (!THEMES.includes(theme)) return;
    if (this.workingCopy) {
      this.workingCopy.look.theme = theme;
      this.#markDirty();
      this.#syncShellThemeClass();
      await this.render({ force: true });
    }
  }

  static async #onSelectTheme(_event, target) {
    if (!this.workingCopy) return;
    const theme = target.dataset.theme;
    if (!THEMES.includes(theme)) return;
    this.workingCopy.look.theme = theme;
    this.#markDirty();
    this.#syncShellThemeClass();
    await this.render({ force: true });
  }

  static async #onSelectLayout(_event, target) {
    if (!this.workingCopy) return;
    const layout = target.dataset.layout;
    if (!LAYOUTS.includes(layout)) return;
    this.workingCopy.look.layout = layout;
    this.#markDirty();
    await this.render({ force: true });
  }

  static async #onExportVisualProfile() {
    if (!this.workingCopy) return;
    const profileJson = JSON.stringify(extractVisualProfile(this.workingCopy), null, 2);
    const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
    if (!DialogV2?.wait) return;

    await DialogV2.wait({
      window: { title: "Export Visual Profile" },
      content: `<div class="boss-encounter-dialog-body">
        <p>Copy this JSON visual profile to reuse theme, layout, shaders, and bar display settings.</p>
        <textarea class="boss-encounter-dialog-textarea" readonly>${escapeHtml(profileJson)}</textarea>
      </div>`,
      buttons: [
        {
          action: "copy",
          label: "Copy to Clipboard",
          callback: async () => {
            await globalThis.navigator?.clipboard?.writeText(profileJson);
            this.#notify("info", "Visual profile copied to clipboard.");
          }
        },
        { action: "close", label: "Close", default: true }
      ]
    });
  }

  static async #onImportVisualProfile() {
    if (!this.workingCopy) return;
    const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
    if (!DialogV2?.wait) return;

    await DialogV2.wait({
      window: { title: "Import Visual Profile" },
      content: `<div class="boss-encounter-dialog-body">
        <p>Paste a Boss Encounter Visual Profile JSON below:</p>
        <textarea name="profileJson" class="boss-encounter-dialog-textarea" placeholder='{"type": "boss-encounter-visual-profile", ...}'></textarea>
      </div>`,
      buttons: [
        {
          action: "apply",
          label: "Apply Profile",
          default: true,
          callback: async (_ev, _btn, dialog) => {
            const raw = dialog?.element?.querySelector('textarea[name="profileJson"]')?.value || "";
            try {
              this.workingCopy = applyVisualProfile(this.workingCopy, raw);
              this.#markDirty();
              this.#syncShellThemeClass();
              this.#notify("info", "Visual profile applied.");
              await this.render();
            } catch (err) {
              this.#notify("error", err.message);
            }
          }
        },
        { action: "cancel", label: "Cancel" }
      ]
    });
  }

  static #onSwitchTab(_event, target) {
    const tabId = target.dataset.tab;
    if (!tabId || tabId === this.activeTab) return;
    this.activeTab = tabId;
    const root = this.element;
    if (!root) return;

    for (const btn of root.querySelectorAll(".boss-encounter-tab-btn")) {
      btn.classList.toggle("is-active", btn.dataset.tab === tabId);
    }
    for (const panel of root.querySelectorAll("[data-tab-panel]")) {
      panel.classList.toggle("is-active", panel.dataset.tabPanel === tabId);
    }
  }

  static async #onApplyBossProfile() {
    if (!this.workingCopy) return;
    const controlled = globalThis.canvas?.tokens?.controlled?.[0];
    if (!controlled) {
      this.#notify("warn", "Selecione um token de Chefão (NPC) na cena ativa primeiro.");
      return;
    }
    await this.#bindBossFromActorAndToken({
      actor: controlled.actor ?? null,
      token: controlled
    });
  }

  static async #onSaveEncounter() {
    if (!this.workingCopy) return;
    try {
      const validation = validateEncounter(this.workingCopy);
      if (!validation.valid) {
        this.#notify("error", validation.errors[0] || "Falha na validação do Chefão.");
        await this.render({ force: true });
        return;
      }
      const saved = await this.#persistEncounter(this.workingCopy);
      this.workingCopy = cloneDeep(saved);
      this.#clearDirty();
      this.#notify("info", `Chefão "${saved.name}" salvo.`);
      await this.render({ force: true });
    } catch (err) {
      console.error("[boss-encounter] Save encounter failed:", err);
      this.#notify("error", err.message || "Erro ao salvar Chefão.");
    }
  }

  static async #onPreviewEncounter() {
    if (!this.workingCopy) return;
    try {
      const normalized = normalizeEncounter(this.workingCopy);
      await this.close();
      if (typeof this.manager?.startEncounter === "function") {
        await this.manager.startEncounter(normalized, { previewOnly: true });
        return;
      }
      if (typeof this.manager?.previewEncounter === "function") {
        await this.manager.previewEncounter(normalized);
        return;
      }
      if (typeof this.overlays?.showIntro === "function") {
        this.overlays.showIntro(normalized, { previewOnly: true });
      }
      if (normalized.effects.arrivalPreset && typeof this.fxEngine?.playEffect === "function") {
        await this.fxEngine.playEffect({
          category: "arrivals",
          presetId: normalized.effects.arrivalPreset,
          tokenId: normalized.bossTokenId,
          intensity: normalized.look.effectIntensity,
          webmPath: normalized.effects.arrivalWebm
        });
      }
    } catch (err) {
      console.error("[boss-encounter] Preview encounter failed:", err);
      this.#notify("error", err.message || "Erro ao iniciar prévia.");
    }
  }

  static async #onPublishEncounter() {
    if (!this.workingCopy) return;
    try {
      if (!this.workingCopy.bossTokenId && !this.workingCopy.bossActorUuid) {
        this.#notify(
          "warn",
          "Vincule um Chefão (token ou ator NPC) antes de iniciar a batalha."
        );
        return;
      }
      const validation = validateEncounter(this.workingCopy);
      if (!validation.valid) {
        this.#notify("error", validation.errors[0] || "Falha na validação do Chefão.");
        await this.render({ force: true });
        return;
      }
      this.workingCopy.published = true;
      const saved = await this.#persistEncounter(this.workingCopy);
      this.workingCopy = cloneDeep(saved);
      this.#clearDirty();

      await this.close();
      if (typeof this.manager?.startEncounter === "function") {
        await this.manager.startEncounter(saved, { previewOnly: false });
      } else if (typeof this.manager?.launchEncounter === "function") {
        await this.manager.launchEncounter(saved);
      } else if (typeof this.manager?.publishEncounter === "function") {
        await this.manager.publishEncounter(saved.id);
      } else {
        this.#notify("info", `Batalha do Chefão "${saved.name}" iniciada.`);
      }
    } catch (err) {
      console.error("[boss-encounter] Publish/launch encounter failed:", err);
      this.#notify("error", err.message || "Erro ao iniciar batalha do Chefão.");
    }
  }

  static async #onLaunchWithPlacement() {
    if (!this.workingCopy) return;
    try {
      if (!this.workingCopy.bossTokenId && !this.workingCopy.bossActorUuid) {
        this.#notify(
          "warn",
          "Vincule um Chefão (token ou ator NPC) antes de posicionar e iniciar a batalha."
        );
        return;
      }
      const validation = validateEncounter(this.workingCopy);
      if (!validation.valid) {
        this.#notify("error", validation.errors[0] || "Falha na validação do Chefão.");
        await this.render({ force: true });
        return;
      }
      this.workingCopy.published = true;
      const saved = await this.#persistEncounter(this.workingCopy);
      this.workingCopy = cloneDeep(saved);
      this.#clearDirty();

      await this.close();
      if (typeof this.manager?.startEncounter === "function") {
        const result = await this.manager.startEncounter(saved, {
          previewOnly: false,
          forcePlacement: true
        });
        if (result?.cancelled) {
          this.#notify("info", "Posicionamento cancelado.");
        }
      } else {
        this.#notify("warn", "Gerenciador de Chefão indisponível.");
      }
    } catch (err) {
      console.error("[boss-encounter] Launch with placement failed:", err);
      this.#notify("error", err.message || "Erro ao posicionar e iniciar a batalha.");
    }
  }

  static async #onOpenGmPanel() {
    if (typeof this.manager?.openGmPanel === "function") {
      await this.manager.openGmPanel();
      return;
    }
    if (
      this.overlays &&
      typeof this.overlays.showGmPanel === "function" &&
      typeof this.manager?.buildGmPanelState === "function" &&
      typeof this.manager?._buildGmPanelCallbacks === "function"
    ) {
      const state = this.manager.getState?.();
      if (state?.status === "idle") {
        this.#notify(
          "info",
          "No active encounter running yet — click 'Publish to Combat Tracker' or 'Preview (only you)' to start."
        );
        return;
      }
      await this.overlays.showGmPanel(
        this.manager.buildGmPanelState(),
        this.manager._buildGmPanelCallbacks()
      );
      return;
    }
    if (typeof this.overlays?.showGmPanel === "function") {
      const enc = this.workingCopy;
      await this.overlays.showGmPanel(
        {
          bossName: enc?.narrative?.title || enc?.name || "Boss Encounter",
          theme: enc?.look?.theme || "ember",
          activePhaseName: enc?.barAndPhases?.phases?.[0]?.name || "Active",
          hp: { value: 100, max: 100, percent: 100 },
          reinforcements: enc?.combat?.reinforcements || []
        },
        {}
      );
      return;
    }
    this.#notify("warn", "No active encounter GM panel controller available.");
  }

  static async #onImportJson() {
    const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
    if (!DialogV2?.wait) return;

    await DialogV2.wait({
      window: { title: "Import Boss Encounter JSON" },
      content: `<div class="boss-encounter-dialog-body">
        <p>Paste exported Boss Encounter JSON below:</p>
        <textarea name="encounterJson" class="boss-encounter-dialog-textarea" placeholder='{"schemaVersion": 1, "encounter": {...}}'></textarea>
      </div>`,
      buttons: [
        {
          action: "import",
          label: "Import",
          default: true,
          callback: async (_ev, _btn, dialog) => {
            const raw = dialog?.element?.querySelector('textarea[name="encounterJson"]')?.value || "";
            try {
              const parsed = parseEncounterJson(raw);
              const imported = createDefaultEncounter({ ...parsed, id: undefined });
              const saved = await this.#persistEncounter(imported);
              this.selectedEncounterId = saved.id;
              this.workingCopy = cloneDeep(saved);
              this.#notify("info", `Imported "${saved.name}".`);
              await this.render();
            } catch (err) {
              this.#notify("error", err.message);
            }
          }
        },
        { action: "cancel", label: "Cancel" }
      ]
    });
  }

  static async #onExportJson() {
    if (!this.workingCopy) return;
    const json = serializeEncounter(this.workingCopy);
    const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
    if (!DialogV2?.wait) return;

    await DialogV2.wait({
      window: { title: `Export JSON — ${escapeHtml(this.workingCopy.name)}` },
      content: `<div class="boss-encounter-dialog-body">
        <textarea class="boss-encounter-dialog-textarea" readonly>${escapeHtml(json)}</textarea>
      </div>`,
      buttons: [
        {
          action: "copy",
          label: "Copy to Clipboard",
          callback: async () => {
            await globalThis.navigator?.clipboard?.writeText(json);
            this.#notify("info", "Encounter JSON copied to clipboard.");
          }
        },
        { action: "close", label: "Close", default: true }
      ]
    });
  }

  static async #onConfigureHpPath() {
    const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
    if (!DialogV2?.wait) return;
    const current = globalThis.game?.settings?.get(MODULE_ID, SETTINGS_KEYS.CUSTOM_HP_PATH) || "";

    await DialogV2.wait({
      window: { title: "Custom Actor HP Dot-Path" },
      content: `<div class="boss-encounter-dialog-body">
        <p>Leave blank for auto-detection (D&amp;D 5e, PF2e, Tormenta 20, generic), or enter a custom dot-path such as <code>system.attributes.hp</code>.</p>
        <input type="text" name="customHpPath" class="boss-encounter-input" value="${escapeHtml(current)}" placeholder="system.attributes.hp" />
      </div>`,
      buttons: [
        {
          action: "save",
          label: "Save Path",
          default: true,
          callback: async (_ev, _btn, dialog) => {
            const val = dialog?.element?.querySelector('input[name="customHpPath"]')?.value?.trim() || "";
            await globalThis.game?.settings?.set(MODULE_ID, SETTINGS_KEYS.CUSTOM_HP_PATH, val);
            this.#notify("info", val ? `Custom HP path set to "${val}".` : "Custom HP path reset to auto-detect.");
            await this.render();
          }
        },
        { action: "cancel", label: "Cancel" }
      ]
    });
  }

  static #onOpenModuleSettings() {
    const sheet = globalThis.game?.settings?.sheet;
    if (sheet && typeof sheet.render === "function") {
      sheet.render(true);
    } else {
      this.#notify("info", "Open Foundry Game Settings -> Configure Settings -> Boss Encounter.");
    }
  }

  static async #onStopAllAudio() {
    if (typeof this.manager?.stopAllAudio === "function") {
      await this.manager.stopAllAudio();
    } else if (typeof this.manager?.audio?.stopAll === "function") {
      await this.manager.audio.stopAll();
    } else if (typeof globalThis.game?.modules?.get(MODULE_ID)?.api?.audioManager?.stopAll === "function") {
      await globalThis.game.modules.get(MODULE_ID).api.audioManager.stopAll();
    }
    this.#notify("info", "Stopped all boss encounter audio.");
  }

  static #onPickFile(_event, target) {
    if (!this.workingCopy) return;
    const path = target.dataset.target;
    const type = target.dataset.type || "any";
    if (!path) return;
    const current = getByDotPath(this.workingCopy, path) || "";
    this.#openFilePicker(type, current, async (picked) => {
      setByDotPath(this.workingCopy, path, picked);
      this.#markDirty();
      await this.render();
    });
  }

  static #onPickPhaseFile(_event, target) {
    if (!this.workingCopy) return;
    const idx = Number(target.dataset.phaseIndex);
    const field = target.dataset.phaseField;
    const type = target.dataset.type || "any";
    const phase = this.workingCopy.barAndPhases.phases[idx];
    if (!phase || !field) return;
    this.#openFilePicker(type, phase[field] || "", async (picked) => {
      phase[field] = picked;
      this.#markDirty();
      await this.render();
    });
  }

  static #onPickMythicPhaseFile(_event, target) {
    if (!this.workingCopy) return;
    const idx = Number(target.dataset.phaseIndex);
    const field = target.dataset.phaseField;
    const type = target.dataset.type || "any";
    const phase = this.workingCopy.barAndPhases.mythic.phases[idx];
    if (!phase || !field) return;
    this.#openFilePicker(type, phase[field] || "", async (picked) => {
      phase[field] = picked;
      this.#markDirty();
      await this.render();
    });
  }

  static async #onPickMythicActor() {
    if (!this.workingCopy) return;
    const controlled = globalThis.canvas?.tokens?.controlled?.[0];
    if (!controlled?.actor?.uuid) {
      this.#notify("warn", "Select a token with an actor on the canvas first.");
      return;
    }
    this.workingCopy.barAndPhases.mythic.newActorUuid = controlled.actor.uuid;
    if (!this.workingCopy.barAndPhases.mythic.newTokenImg) {
      this.workingCopy.barAndPhases.mythic.newTokenImg =
        controlled.document?.texture?.src || controlled.actor.img || "";
    }
    this.#markDirty();
    await this.render();
  }

  static async #onTestEffect(_event, target) {
    if (!this.workingCopy) return;
    const category = target.dataset.category || "arrivals";
    const field = target.dataset.field;
    const webmField = target.dataset.webmField;
    const presetId = field ? getByDotPath(this.workingCopy, field) : "";
    const webmPath = webmField ? getByDotPath(this.workingCopy, webmField) : "";

    if (!presetId && !webmPath) {
      this.#notify("warn", "Choose a shader preset or .webm overlay first.");
      return;
    }

    const tokenId =
      this.workingCopy.bossTokenId || globalThis.canvas?.tokens?.controlled?.[0]?.id || "";

    if (category === "terrains" && typeof this.fxEngine?.setTerrain === "function") {
      await this.fxEngine.setTerrain({
        presetId,
        tokenId,
        intensity: this.workingCopy.look.effectIntensity
      });
      return;
    }

    if (typeof this.fxEngine?.playEffect === "function") {
      await this.fxEngine.playEffect({
        category,
        presetId,
        tokenId,
        intensity: this.workingCopy.look.effectIntensity,
        webmPath
      });
      return;
    }

    this.#notify("warn", "BossFxEngine is not active on this canvas.");
  }

  static async #onTestSfx(_event, target) {
    const cue = target.dataset.cue;
    if (!cue) return;
    const enc = this.workingCopy;
    const customMap = {
      arrival: enc?.audio?.arrivalSfx || "",
      phase: enc?.audio?.phaseSfx || "",
      mythic: enc?.audio?.mythicSfx || "",
      defeat: enc?.audio?.defeatSfx || ""
    };
    const customSrc = customMap[cue] || "";

    let style = "default";
    const presetId =
      cue === "arrival"
        ? enc?.effects?.arrivalPreset
        : cue === "phase"
          ? enc?.effects?.phaseDefaultPreset
          : cue === "defeat"
            ? enc?.effects?.defeatPreset
            : "";
    if (presetId) {
      const allPresets = [
        ...(FX_CATALOG?.arrivals || []),
        ...(FX_CATALOG?.phases || []),
        ...(FX_CATALOG?.terrains || []),
        ...(FX_CATALOG?.defeats || [])
      ];
      style = allPresets.find((p) => p.id === presetId)?.shaderType || "default";
    }

    const opts = {
      customSrc,
      volume: enc?.audio?.volume ?? 0.8,
      style,
      enableBuiltIn: true
    };

    if (typeof this.manager?.audio?.playSfx === "function") {
      await this.manager.audio.playSfx(cue, opts);
      return;
    }
    const apiPlaySfx = globalThis.game?.modules?.get(MODULE_ID)?.api?.playSfx;
    if (typeof apiPlaySfx === "function") {
      await apiPlaySfx(cue, opts);
      return;
    }
    this.#notify("warn", "Sistema de SFX indisponível.");
  }

  static async #onCreateTriggerMacro() {
    if (!this.workingCopy) return;
    try {
      const validation = validateEncounter(this.workingCopy);
      if (!validation.valid) {
        this.#notify("error", validation.errors[0] || "Falha na validação do Chefão.");
        await this.render({ force: true });
        return;
      }
      const saved = await this.#persistEncounter(this.workingCopy);
      this.workingCopy = cloneDeep(saved);
      this.#clearDirty();

      const createMacro =
        this.manager?.createTriggerMacro?.bind(this.manager) ??
        globalThis.game?.modules?.get(MODULE_ID)?.api?.createTriggerMacro;
      if (typeof createMacro !== "function") {
        this.#notify("warn", "Criador de macro de gatilho indisponível.");
        return;
      }
      await createMacro(saved.id);
      this.#notify("info", `Macro de gatilho criada na Hotbar para "${saved.name}".`);
      await this.render({ force: true });
    } catch (err) {
      console.error("[boss-encounter] Create trigger macro failed:", err);
      this.#notify("error", err.message || "Erro ao criar macro de gatilho.");
    }
  }

  static async #onClearTerrain() {
    if (typeof this.fxEngine?.clearTerrain === "function") {
      await this.fxEngine.clearTerrain();
    }
  }

  static async #onCheckMedia() {
    if (!this.workingCopy) return;
    const enc = this.workingCopy;
    const entries = [
      { label: "Boss Art", path: enc.look.artPath },
      { label: "Background", path: enc.look.backgroundPath },
      { label: "Arrival .webm", path: enc.effects.arrivalWebm },
      { label: "Defeat .webm", path: enc.effects.defeatWebm },
      { label: "Intro Audio", path: enc.audio.introTrack },
      { label: "Combat Audio", path: enc.audio.combatTrack },
      { label: "Phase Audio", path: enc.audio.phaseTrack },
      { label: "Mythic Audio", path: enc.audio.mythicTrack },
      { label: "Victory Audio", path: enc.audio.victoryTrack },
      { label: "Mythic Token Img", path: enc.barAndPhases.mythic.newTokenImg }
    ].filter((e) => typeof e.path === "string" && e.path.trim().length > 0);

    if (entries.length === 0) {
      this.mediaChecks = [
        { label: "Media", ok: true, message: "No external media paths configured (shaders only)." }
      ];
      await this.render();
      return;
    }

    const results = [];
    for (const item of entries) {
      const clean = item.path.trim();
      let ok = true;
      let message = "Configured";
      if (typeof globalThis.srcExists === "function") {
        try {
          ok = await globalThis.srcExists(clean);
          message = ok ? "Found" : "File missing or unreachable";
        } catch {
          ok = false;
          message = "Could not verify path";
        }
      } else if (typeof globalThis.fetch === "function" && !clean.startsWith("data:")) {
        try {
          const resp = await globalThis.fetch(clean, { method: "HEAD" });
          ok = resp.ok;
          message = ok ? "Found" : `HTTP ${resp.status}`;
        } catch {
          ok = false;
          message = "Path unreachable";
        }
      }
      results.push({ label: item.label, ok, message });
    }

    this.mediaChecks = results;
    await this.render();
  }

  static async #onSyncSelectedNpcTokens() {
    if (!this.workingCopy) return;
    const controlled = globalThis.canvas?.tokens?.controlled || [];
    const npcIds = controlled
      .filter((t) => !t.actor?.hasPlayerOwner)
      .map((t) => t.id);
    this.workingCopy.combat.selectedMonsterTokenIds = npcIds;
    this.#markDirty();
    this.#notify("info", `Selected ${npcIds.length} NPC token(s) from canvas.`);
    await this.render();
  }

  static async #onAddReinforcementGroup() {
    if (!this.workingCopy) return;
    const idx = this.workingCopy.combat.reinforcements.length + 1;
    this.workingCopy.combat.reinforcements.push({
      id: `reinf-${Date.now().toString(36)}-${idx}`,
      name: `Reinforcement Wave ${idx}`,
      tokenIds: [],
      revealed: false
    });
    this.#markDirty();
    await this.render();
  }

  static async #onRemoveReinforcementGroup(_event, target) {
    if (!this.workingCopy) return;
    const idx = Number(target.dataset.index);
    this.workingCopy.combat.reinforcements.splice(idx, 1);
    this.#markDirty();
    await this.render();
  }

  static async #onBindReinforcementTokens(_event, target) {
    if (!this.workingCopy) return;
    const idx = Number(target.dataset.index);
    const group = this.workingCopy.combat.reinforcements[idx];
    if (!group) return;
    const controlledHidden = (globalThis.canvas?.tokens?.controlled || [])
      .filter((t) => Boolean(t.document?.hidden))
      .map((t) => t.id);

    if (controlledHidden.length === 0) {
      this.#notify("warn", "Select hidden tokens on the canvas to bind them.");
      return;
    }
    const merged = new Set([...(group.tokenIds || []), ...controlledHidden]);
    group.tokenIds = [...merged];
    this.#markDirty();
    await this.render();
  }

  static async #onAddPhase() {
    if (!this.workingCopy) return;
    const phases = this.workingCopy.barAndPhases.phases;
    if (phases.length >= MAX_PHASES) return;
    phases.push(createBlankPhase(phases.length));
    this.#markDirty();
    await this.render();
  }

  static async #onRemovePhase(_event, target) {
    if (!this.workingCopy) return;
    const idx = Number(target.dataset.index);
    this.workingCopy.barAndPhases.phases.splice(idx, 1);
    this.#markDirty();
    await this.render();
  }

  static async #onMovePhaseUp(_event, target) {
    if (!this.workingCopy) return;
    const idx = Number(target.dataset.index);
    const phases = this.workingCopy.barAndPhases.phases;
    if (idx <= 0 || idx >= phases.length) return;
    [phases[idx - 1], phases[idx]] = [phases[idx], phases[idx - 1]];
    this.#markDirty();
    await this.render();
  }

  static async #onMovePhaseDown(_event, target) {
    if (!this.workingCopy) return;
    const idx = Number(target.dataset.index);
    const phases = this.workingCopy.barAndPhases.phases;
    if (idx < 0 || idx >= phases.length - 1) return;
    [phases[idx], phases[idx + 1]] = [phases[idx + 1], phases[idx]];
    this.#markDirty();
    await this.render();
  }

  static async #onAddMythicPhase() {
    if (!this.workingCopy) return;
    const phases = this.workingCopy.barAndPhases.mythic.phases;
    if (phases.length >= MAX_PHASES) return;
    phases.push(createBlankPhase(phases.length));
    this.#markDirty();
    await this.render();
  }

  static async #onRemoveMythicPhase(_event, target) {
    if (!this.workingCopy) return;
    const idx = Number(target.dataset.index);
    this.workingCopy.barAndPhases.mythic.phases.splice(idx, 1);
    this.#markDirty();
    await this.render();
  }

  static async #onMoveMythicPhaseUp(_event, target) {
    if (!this.workingCopy) return;
    const idx = Number(target.dataset.index);
    const phases = this.workingCopy.barAndPhases.mythic.phases;
    if (idx <= 0 || idx >= phases.length) return;
    [phases[idx - 1], phases[idx]] = [phases[idx], phases[idx - 1]];
    this.#markDirty();
    await this.render();
  }

  static async #onMoveMythicPhaseDown(_event, target) {
    if (!this.workingCopy) return;
    const idx = Number(target.dataset.index);
    const phases = this.workingCopy.barAndPhases.mythic.phases;
    if (idx < 0 || idx >= phases.length - 1) return;
    [phases[idx], phases[idx + 1]] = [phases[idx + 1], phases[idx]];
    this.#markDirty();
    await this.render();
  }
}
