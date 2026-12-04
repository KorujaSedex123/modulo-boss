import {
  MODULE_ID,
  ENCOUNTER_STATES,
  SETTINGS_KEYS,
  SOCKET_EVENTS
} from "./constants.mjs";
import {
  createDefaultEncounter,
  normalizeEncounter,
  validateEncounter,
  serializeEncounter,
  parseEncounterJson,
  extractVisualProfile,
  applyVisualProfile,
  getDefaultTerrainForTheme
} from "./schema.mjs";
import { SystemAdapter } from "./system-adapter.mjs";
import { getSetting, setSetting } from "./settings.mjs";
import { getPresetById } from "./fx/shader-presets.mjs";

export const BUILTIN_TEMPLATES = Object.freeze([
  {
    templateId: "dragon-boss",
    templateName: "Dragon Boss",
    description: "Volcanic ember wyrm with multi-phase breath thresholds and mythic awakening.",
    config: {
      name: "Ancient Ember Wyrm",
      look: { theme: "ember", layout: "full-bleed", screenShake: "strong", effectIntensity: 1.2 },
      effects: { terrainPreset: "magma-cracks" },
      narrative: {
        title: "Ignis Rex, Sovereign of Ash",
        subtitle: "Lord of the Obsidian Caldera",
        introQuote: "Kneel before the eternal flame.",
        victoryTitle: "The Wyrm Falls",
        victorySubtitle: "The caldera grows silent at last.",
        defeatTitle: "Consumed by Ash",
        defeatSubtitle: "Only embers remain."
      },
      barAndPhases: {
        showBar: true,
        showPercentage: true,
        phases: [
          {
            id: "dragon-p1",
            name: "Wings of Cinder",
            subtitle: "The wyrm takes to the burning sky",
            hpPercent: 75,
            announcement: "Blazing updrafts scorch the arena!"
          },
          {
            id: "dragon-p2",
            name: "Molten Heart",
            subtitle: "Scales crack with blinding magma",
            hpPercent: 40,
            announcement: "The dragon's fury erupts without restraint!"
          }
        ],
        mythic: {
          enabled: true,
          triggerAtZero: true,
          name: "Solar Rebirth",
          subtitle: "Risen from the dying embers",
          newMaxHp: 250,
          refreshLegendaryActions5e: true,
          phases: [
            {
              id: "dragon-m1",
              name: "Supernova",
              subtitle: "Final desperate inferno",
              hpPercent: 50,
              announcement: "The dying star collapses inward!"
            }
          ]
        }
      }
    }
  },
  {
    templateId: "lich-necromancer",
    templateName: "Lich / Necromancer",
    description: "Gothic silver-violet archlich with phylactery mythic revival and hidden undead waves.",
    config: {
      name: "Archlich Malakor",
      look: { theme: "requiem", layout: "art-left", screenShake: "medium", effectIntensity: 1.0 },
      effects: { terrainPreset: "void-corrupt" },
      narrative: {
        title: "Malakor, Weaver of Graves",
        subtitle: "Undying Magister of the Pale Spire",
        introQuote: "Death is merely the beginning of service.",
        victoryTitle: "Phylactery Shattered",
        victorySubtitle: "The restless dead collapse to dust.",
        defeatTitle: "Claimed by the Crypt",
        defeatSubtitle: "Your souls join his eternal choir."
      },
      barAndPhases: {
        showBar: true,
        showPercentage: true,
        phases: [
          {
            id: "lich-p1",
            name: "Rite of Bone",
            subtitle: "Necrotic wards flare to life",
            hpPercent: 66,
            announcement: "Ancient graves split open around the hall!"
          },
          {
            id: "lich-p2",
            name: "Soul Harvest",
            subtitle: "Arcane frost grips the living",
            hpPercent: 33,
            announcement: "The air freezes with whispered lamentations!"
          }
        ],
        mythic: {
          enabled: true,
          triggerAtZero: true,
          name: "Phylactery Unbound",
          subtitle: "Death refused — true lich form unleashed",
          newMaxHp: 180,
          refreshLegendaryActions5e: true,
          phases: []
        }
      }
    }
  },
  {
    templateId: "abyssal-demon",
    templateName: "Abyssal Demon",
    description: "Relentless crimson fiend with escalating blood-frenzy phases.",
    config: {
      name: "Khorvath the Bloodforged",
      look: { theme: "ember", layout: "centred", screenShake: "strong", effectIntensity: 1.3 },
      effects: { terrainPreset: "blood-pool" },
      narrative: {
        title: "Khorvath, Scourge of the Pit",
        subtitle: "General of the Shattered Gate",
        introQuote: "Steel breaks. Flesh burns. Only war endures.",
        victoryTitle: "Banished to the Abyss",
        victorySubtitle: "The rift seals in thunderous silence.",
        defeatTitle: "Slaughtered",
        defeatSubtitle: "The abyssal tide surges unchecked."
      },
      barAndPhases: {
        showBar: true,
        showPercentage: true,
        phases: [
          {
            id: "demon-p1",
            name: "Blood Frenzy",
            subtitle: "Chains shatter across the floor",
            hpPercent: 75,
            announcement: "Khorvath casts aside his restraints!"
          },
          {
            id: "demon-p2",
            name: "Hellfire Rupture",
            subtitle: "The ground splits with abyssal flame",
            hpPercent: 50,
            announcement: "Brimstone erupts from beneath your feet!"
          },
          {
            id: "demon-p3",
            name: "Wrath Unchained",
            subtitle: "Every blow echoes with doom",
            hpPercent: 25,
            announcement: "The demon fights with apocalyptic rage!"
          }
        ],
        mythic: { enabled: false }
      }
    }
  },
  {
    templateId: "eldritch-titan",
    templateName: "Eldritch Titan",
    description: "Astral prism entity distorting reality across phases and a cosmic mythic state.",
    config: {
      name: "Xylaroth, Beyond the Veil",
      look: { theme: "prism", layout: "art-right", screenShake: "subtle", effectIntensity: 1.1 },
      effects: { terrainPreset: "arcane-runes" },
      narrative: {
        title: "Xylaroth of the Fractured Star",
        subtitle: "Herald of the Astral Horizon",
        introQuote: "Time bends. Geometry screams.",
        victoryTitle: "Anomaly Collapsed",
        victorySubtitle: "Reality knits itself back together.",
        defeatTitle: "Unmade",
        defeatSubtitle: "The stars forget your names."
      },
      barAndPhases: {
        showBar: true,
        showPercentage: true,
        phases: [
          {
            id: "titan-p1",
            name: "Prismatic Fracture",
            subtitle: "Gravity warps around the monolith",
            hpPercent: 60,
            announcement: "Space tears into shimmering shards!"
          },
          {
            id: "titan-p2",
            name: "Horizon Shift",
            subtitle: "Echoes of other timelines bleed through",
            hpPercent: 30,
            announcement: "Astral static overwhelms the senses!"
          }
        ],
        mythic: {
          enabled: true,
          triggerAtZero: true,
          name: "Void Singularity",
          subtitle: "The shell breaks — pure starlight remains",
          newMaxHp: 220,
          refreshLegendaryActions5e: false,
          phases: [
            {
              id: "titan-m1",
              name: "Event Horizon",
              subtitle: "Reality teeters on collapse",
              hpPercent: 50,
              announcement: "Light itself bends toward the core!"
            }
          ]
        }
      }
    }
  }
]);

function createNoopFx() {
  return {
    playEffect: async () => null,
    setTerrain: async () => null,
    clearTerrain: async () => null,
    triggerScreenShake: () => null,
    clearAll: async () => null
  };
}

function createNoopOverlays() {
  return {
    showIntro: async () => null,
    showInitiativeStage: async () => null,
    updateInitiativeStage: () => null,
    hideInitiativeStage: () => null,
    showBossBar: async () => null,
    updateBossBar: () => null,
    announcePhase: async () => null,
    hideBossBar: () => null,
    showGmPanel: async () => null,
    updateGmPanel: () => null,
    hideGmPanel: () => null,
    showEnding: async () => null,
    hideAll: () => null
  };
}

function createNoopAudio() {
  return {
    playTrack: async () => null,
    playCue: async () => null,
    stopCurrentTrack: async () => null,
    stopAll: async () => null,
    setVolume: () => null
  };
}

function createNoopSocket() {
  return {
    emit: () => null,
    emitAsGM: () => null,
    emitToGM: () => null,
    register: () => () => {}
  };
}

function createDefaultStore(initialEncounters = {}, initialTemplates = {}) {
  let encounters = { ...initialEncounters };
  let templates = { ...initialTemplates };
  let activeState = null;

  return {
    getEncounters() {
      const saved = getSetting(SETTINGS_KEYS.ENCOUNTERS, null);
      if (saved && typeof saved === "object") return { ...saved };
      return { ...encounters };
    },
    async setEncounters(next) {
      encounters = { ...next };
      if (globalThis.game?.settings) {
        await setSetting(SETTINGS_KEYS.ENCOUNTERS, encounters);
      }
    },
    getTemplates() {
      const saved = getSetting(SETTINGS_KEYS.TEMPLATES, null);
      if (saved && typeof saved === "object") return { ...saved };
      return { ...templates };
    },
    async setTemplates(next) {
      templates = { ...next };
      if (globalThis.game?.settings) {
        await setSetting(SETTINGS_KEYS.TEMPLATES, templates);
      }
    },
    getActiveState() {
      const saved = getSetting(SETTINGS_KEYS.ACTIVE_STATE, null);
      return saved ?? activeState;
    },
    async setActiveState(state) {
      activeState = state;
      if (globalThis.game?.settings) {
        await setSetting(SETTINGS_KEYS.ACTIVE_STATE, state);
      }
    }
  };
}

function rollDie(sides = 20, rng = Math.random) {
  return Math.floor(rng() * sides) + 1;
}

function evaluateInitiativeFormula(formula = "1d20", rollMode = "normal", rng = Math.random) {
  const match = String(formula || "1d20").trim().match(/^(\d*)d(\d+)\s*([+-]\s*\d+)?/i);
  const count = match && match[1] ? Math.max(1, Number(match[1])) : 1;
  const sides = match && match[2] ? Math.max(2, Number(match[2])) : 20;
  const mod = match && match[3] ? Number(match[3].replace(/\s+/g, "")) : 0;

  if (count === 1 && sides === 20 && (rollMode === "advantage" || rollMode === "disadvantage")) {
    const r1 = rollDie(20, rng);
    const r2 = rollDie(20, rng);
    const chosen = rollMode === "advantage" ? Math.max(r1, r2) : Math.min(r1, r2);
    return {
      total: chosen + mod,
      rolls: [r1, r2],
      chosen,
      mod,
      formula: `${rollMode === "advantage" ? "2d20kh" : "2d20kl"}${mod >= 0 ? (mod ? ` + ${mod}` : "") : ` - ${Math.abs(mod)}`}`
    };
  }

  const rolls = [];
  let sum = 0;
  for (let i = 0; i < count; i++) {
    const r = rollDie(sides, rng);
    rolls.push(r);
    sum += r;
  }
  return {
    total: sum + mod,
    rolls,
    chosen: sum,
    mod,
    formula: String(formula || "1d20")
  };
}

export class EncounterManager {
  constructor({
    socket = null,
    audio = null,
    fx = null,
    overlays = null,
    adapter = null,
    store = null
  } = {}) {
    this.socket = socket ?? createNoopSocket();
    this.audio = audio ?? createNoopAudio();
    this.fx = fx ?? createNoopFx();
    this.overlays = overlays ?? createNoopOverlays();
    this.adapter = adapter ?? new SystemAdapter();
    this.store = store ?? createDefaultStore();

    this._introTimer = null;
    this._firedRegionTriggers = new Set();
    this._triggeringLock = false;
    this._resetRuntime();
  }

  _resetRuntime() {
    if (this._introTimer) {
      clearTimeout(this._introTimer);
      this._introTimer = null;
    }
    this.runtime = {
      status: ENCOUNTER_STATES.IDLE,
      encounterId: null,
      encounter: null,
      previewOnly: false,
      skipInitiativeStage: false,
      hp: { value: 0, max: 0, temp: 0, percent: 100 },
      activePhaseId: null,
      activePhaseName: "",
      activePhaseSubtitle: "",
      triggeredPhaseKeys: new Set(),
      isMythic: false,
      mythicTriggered: false,
      outcome: null,
      activeReinforcementIds: new Set(),
      initiative: {
        mode: "stage",
        publicMonsterRolls: false,
        lastRoll: null,
        lastRollDie: null,
        lastRollBreakdown: "",
        lastRolledId: null,
        lastRollMode: "normal",
        lastRollSeq: 0,
        participants: []
      },
      bossActor: null,
      bossToken: null,
      foundryCombat: null,
      arrivalPlayed: false,
      spawnCoords: null,
      sceneSnapshot: null,
      legendary: {
        enabled: false,
        actions: { value: 0, max: 0 },
        resistances: { value: 0, max: 0 },
        showOnBossBar: true,
        lairActionEnabled: false,
        lairInitiative: 20,
        lairTriggeredRound: 0,
        lastTurnKey: ""
      }
    };
  }

  getState() {
    return {
      status: this.runtime.status,
      encounterId: this.runtime.encounterId,
      encounter: this.runtime.encounter,
      previewOnly: this.runtime.previewOnly,
      hp: { ...this.runtime.hp },
      activePhaseId: this.runtime.activePhaseId,
      activePhaseName: this.runtime.activePhaseName,
      activePhaseSubtitle: this.runtime.activePhaseSubtitle,
      triggeredPhaseKeys: Array.from(this.runtime.triggeredPhaseKeys),
      isMythic: this.runtime.isMythic,
      mythicTriggered: this.runtime.mythicTriggered,
      outcome: this.runtime.outcome,
      activeReinforcementIds: Array.from(this.runtime.activeReinforcementIds),
      legendary: {
        ...this.runtime.legendary,
        actions: { ...this.runtime.legendary.actions },
        resistances: { ...this.runtime.legendary.resistances }
      },
      initiative: {
        ...this.runtime.initiative,
        participants: this.runtime.initiative.participants.map((p) => ({ ...p }))
      }
    };
  }

  // ---------------------------------------------------------------------------
  // CRUD & Templates
  // ---------------------------------------------------------------------------

  listEncounters() {
    const map = this.store.getEncounters();
    return Object.values(map).map((item) => normalizeEncounter(item));
  }

  getEncounter(id) {
    if (!id) return null;
    const map = this.store.getEncounters();
    const found = map[id];
    return found ? normalizeEncounter(found) : null;
  }

  async saveEncounter(rawConfig) {
    const normalized = normalizeEncounter(rawConfig);
    const map = this.store.getEncounters();
    map[normalized.id] = normalized;
    await this.store.setEncounters(map);
    return normalized;
  }

  async deleteEncounter(id) {
    const map = this.store.getEncounters();
    if (!map[id]) return false;
    delete map[id];
    await this.store.setEncounters(map);
    return true;
  }

  async duplicateEncounter(id) {
    const existing = this.getEncounter(id);
    if (!existing) return null;
    const copy = createDefaultEncounter({
      ...existing,
      id: undefined,
      name: `${existing.name} (Copy)`,
      published: false
    });
    return this.saveEncounter(copy);
  }

  async publishEncounter(id) {
    const existing = this.getEncounter(id);
    if (!existing) throw new Error(`Encounter "${id}" not found.`);
    const validation = validateEncounter(existing);
    if (!validation.valid) {
      throw new Error(`Cannot publish invalid encounter: ${validation.errors.join("; ")}`);
    }
    const updated = { ...existing, published: true };
    return this.saveEncounter(updated);
  }

  /**
   * Find an already-registered Boss encounter matching a token, actor UUID, or base actor ID.
   */
  findEncounterForBoss({ tokenId = "", actorUuid = "", actorId = "" } = {}) {
    const encounters = this.listEncounters();
    const resolvedActorId = actorId || (actorUuid ? actorUuid.split(".").pop() : "");

    if (tokenId) {
      const byToken = encounters.find((enc) => enc.bossTokenId === tokenId);
      if (byToken) return byToken;
    }

    if (actorUuid) {
      const byUuid = encounters.find((enc) => enc.bossActorUuid === actorUuid);
      if (byUuid) return byUuid;
    }

    if (resolvedActorId) {
      const byActorId = encounters.find((enc) => {
        if (!enc.bossActorUuid) return false;
        const encBaseId = enc.bossActorUuid.split(".").pop();
        if (encBaseId !== resolvedActorId) return false;
        return !enc.bossTokenId || !tokenId || enc.bossTokenId === tokenId;
      });
      if (byActorId) return byActorId;
    }

    return null;
  }

  /**
   * Register (or retrieve existing) Boss encounter directly from an NPC Actor or Token.
   */
  async registerBossFromTarget({ actor = null, token = null, sceneId = "" } = {}) {
    const resolvedToken = token ?? null;
    const resolvedActor = actor ?? resolvedToken?.actor ?? null;

    if (!resolvedActor && !resolvedToken) {
      throw new Error("Select an NPC token or actor to register as a Boss.");
    }
    if (resolvedActor?.hasPlayerOwner) {
      throw new Error("Only NPC actors or tokens can be registered as a Boss.");
    }

    const tokenId = resolvedToken?.id || resolvedToken?.document?.id || "";
    const actorUuid = resolvedActor?.uuid || "";
    const actorId = resolvedActor?.id || (actorUuid ? actorUuid.split(".").pop() : "");
    const targetSceneId =
      sceneId ||
      resolvedToken?.scene?.id ||
      resolvedToken?.document?.parent?.id ||
      globalThis.canvas?.scene?.id ||
      "";

    const existing = this.findEncounterForBoss({ tokenId, actorUuid, actorId });
    if (existing) {
      let dirty = false;
      const patched = {
        ...existing,
        look: { ...existing.look },
        narrative: { ...existing.narrative }
      };
      if (!patched.sceneId && targetSceneId) {
        patched.sceneId = targetSceneId;
        dirty = true;
      }
      if (!patched.bossTokenId && tokenId) {
        patched.bossTokenId = tokenId;
        dirty = true;
      }
      if (!patched.bossActorUuid && actorUuid) {
        patched.bossActorUuid = actorUuid;
        dirty = true;
      }
      if (!patched.look.artPath) {
        const img = resolvedActor?.img || resolvedToken?.document?.texture?.src || resolvedToken?.texture?.src || "";
        if (img) {
          patched.look.artPath = img;
          dirty = true;
        }
      }
      const saved = dirty ? await this.saveEncounter(patched) : existing;
      return { encounter: saved, created: false };
    }

    const bossTitle = resolvedActor?.name || resolvedToken?.name || "Novo Chefão";
    const artPath =
      resolvedActor?.img ||
      resolvedToken?.document?.texture?.src ||
      resolvedToken?.texture?.src ||
      "";

    const created = createDefaultEncounter({
      name: bossTitle,
      sceneId: targetSceneId,
      bossTokenId: tokenId,
      bossActorUuid: actorUuid,
      look: { artPath },
      narrative: { title: bossTitle }
    });
    const saved = await this.saveEncounter(created);
    return { encounter: saved, created: true };
  }

  listTemplates() {
    const customMap = this.store.getTemplates();
    const custom = Object.values(customMap).map((tpl) => ({
      templateId: tpl.templateId,
      templateName: tpl.templateName,
      description: tpl.description || "",
      builtin: false,
      config: normalizeEncounter(tpl.config)
    }));
    const builtins = BUILTIN_TEMPLATES.map((tpl) => ({
      ...tpl,
      builtin: true,
      config: normalizeEncounter(tpl.config)
    }));
    return [...builtins, ...custom];
  }

  async createFromTemplate(templateId, overrides = {}) {
    const tpl = this.listTemplates().find((item) => item.templateId === templateId);
    if (!tpl) {
      throw new Error(`Template "${templateId}" not found.`);
    }
    const encounter = createDefaultEncounter({
      ...tpl.config,
      ...overrides,
      id: overrides.id ?? undefined,
      published: false
    });
    return this.saveEncounter(encounter);
  }

  async saveAsTemplate(encounterId, templateName = "") {
    const existing = this.getEncounter(encounterId);
    if (!existing) throw new Error(`Encounter "${encounterId}" not found.`);
    const tplId = `tpl-${Date.now().toString(36)}`;
    const templates = this.store.getTemplates();
    templates[tplId] = {
      templateId: tplId,
      templateName: templateName.trim() || existing.name,
      description: existing.narrative?.subtitle || "",
      config: { ...existing, sceneId: "", bossActorUuid: "", bossTokenId: "", published: false }
    };
    await this.store.setTemplates(templates);
    return templates[tplId];
  }

  exportEncounterJson(id) {
    const existing = this.getEncounter(id);
    if (!existing) throw new Error(`Encounter "${id}" not found.`);
    return serializeEncounter(existing);
  }

  async importEncounterJson(json) {
    const parsed = parseEncounterJson(json);
    const fresh = createDefaultEncounter({
      ...parsed,
      id: undefined,
      published: false
    });
    return this.saveEncounter(fresh);
  }

  exportVisualProfile(id) {
    const existing = this.getEncounter(id);
    if (!existing) throw new Error(`Encounter "${id}" not found.`);
    return JSON.stringify(extractVisualProfile(existing), null, 2);
  }

  async importVisualProfile(id, profileJson) {
    const existing = this.getEncounter(id);
    if (!existing) throw new Error(`Encounter "${id}" not found.`);
    const updated = applyVisualProfile(existing, profileJson);
    return this.saveEncounter(updated);
  }

  // ---------------------------------------------------------------------------
  // Encounter Runtime Lifecycle
  // ---------------------------------------------------------------------------

  _broadcast(eventType, payload = {}) {
    if (this.runtime.previewOnly) return null;
    return this.socket.emitAsGM(eventType, payload);
  }

  async _triggerSfx(cueName, { customSrc = "", style = "default" } = {}) {
    if (!cueName) return false;
    const enc = this.runtime.encounter;
    const enableBuiltIn = enc?.audio?.enableBuiltInSfx !== false;
    const volume = enc?.audio?.volume ?? 0.8;
    const payload = { cueName, customSrc, volume, style, enableBuiltIn };
    this._broadcast(SOCKET_EVENTS.PLAY_SFX, payload);
    if (typeof this.audio?.playSfx === "function") {
      return this.audio.playSfx(cueName, { customSrc, volume, style, enableBuiltIn });
    }
    return false;
  }

  async _resolveBossActorAndToken(encounter, actorOverride = null, tokenOverride = null) {
    let actor = actorOverride;
    let token = tokenOverride;

    if (!token && encounter.bossTokenId && globalThis.canvas?.tokens?.get) {
      token = globalThis.canvas.tokens.get(encounter.bossTokenId) ?? null;
    }

    const baseActorId = encounter.bossActorUuid ? encounter.bossActorUuid.split(".").pop() : "";
    if (!token && (encounter.bossActorUuid || baseActorId)) {
      const placeables = globalThis.canvas?.tokens?.placeables ?? [];
      token =
        placeables.find(
          (t) =>
            (encounter.bossActorUuid && t.actor?.uuid === encounter.bossActorUuid) ||
            (baseActorId && (t.actor?.id === baseActorId || t.document?.actorId === baseActorId))
        ) ?? null;
    }

    if (!actor && token?.actor) {
      actor = token.actor;
    }
    if (!actor && encounter.bossActorUuid && typeof globalThis.fromUuid === "function") {
      try {
        actor = await globalThis.fromUuid(encounter.bossActorUuid);
      } catch {
        actor = null;
      }
    }
    if (!actor && baseActorId && globalThis.game?.actors?.get) {
      actor = globalThis.game.actors.get(baseActorId) ?? null;
    }

    return { actor, token };
  }

  async _ensureFoundryCombat(encounter) {
    if (this.runtime.previewOnly) return null;
    const gameRef = globalThis.game;
    const sceneId = globalThis.canvas?.scene?.id || encounter?.sceneId || "";

    try {
      let combat = gameRef?.combat ?? this.runtime.foundryCombat ?? null;
      if (!combat && globalThis.Combat?.create && sceneId) {
        combat = await globalThis.Combat.create({ scene: sceneId });
        if (typeof combat?.activate === "function") {
          await combat.activate();
        }
      }
      this.runtime.foundryCombat = combat ?? null;
      if (!combat || typeof combat.createEmbeddedDocuments !== "function") {
        return combat;
      }

      const existingTokenIds = new Set((combat.combatants ?? []).map((c) => c.tokenId).filter(Boolean));
      const toCreate = [];
      const addTokenToCombat = (tok) => {
        if (!tok?.id || existingTokenIds.has(tok.id)) return;
        existingTokenIds.add(tok.id);
        toCreate.push({
          tokenId: tok.id,
          sceneId: tok.scene?.id || tok.document?.parent?.id || sceneId,
          actorId: tok.actor?.id ?? tok.document?.actorId ?? ""
        });
      };

      if (this.runtime.bossToken) {
        addTokenToCombat(this.runtime.bossToken);
      }

      const placeables = globalThis.canvas?.tokens?.placeables ?? [];
      const selectedMinions = new Set(encounter?.combat?.selectedMonsterTokenIds ?? []);
      for (const tok of placeables) {
        const isPlayer = Boolean(tok.actor?.hasPlayerOwner);
        const isHidden = Boolean(tok.document?.hidden);
        if ((isPlayer && !isHidden) || selectedMinions.has(tok.id)) {
          addTokenToCombat(tok);
        }
      }

      if (toCreate.length > 0) {
        await combat.createEmbeddedDocuments("Combatant", toCreate);
      }
      return combat;
    } catch (err) {
      console.warn("[boss-encounter] Could not ensure Foundry Combat:", err);
      return null;
    }
  }

  _getTokenCoords(token) {
    if (!token) return { x: undefined, y: undefined };
    const x = token.center?.x ?? (Number.isFinite(token.x) ? token.x + (token.w ?? 0) / 2 : undefined);
    const y = token.center?.y ?? (Number.isFinite(token.y) ? token.y + (token.h ?? 0) / 2 : undefined);
    return { x, y };
  }

  async _spawnOrPositionBossToken(encounter, { actor = null, token = null, placement, previewOnly = false } = {}) {
    if (previewOnly || !placement) {
      return { token, actor, spawnCoords: placement ?? null };
    }

    const scene = globalThis.canvas?.scene;
    if (token && token.document && typeof token.document.update === "function") {
      await token.document.update({
        x: placement.x,
        y: placement.y,
        rotation: placement.rotation ?? 0,
        hidden: encounter.timing.autoRevealToken ? true : token.document.hidden
      });
      return { token, actor: token.actor ?? actor, spawnCoords: placement };
    }

    if (!token && scene && typeof scene.createEmbeddedDocuments === "function") {
      let tokenData = null;
      if (typeof actor?.getTokenDocument === "function") {
        try {
          const doc = await actor.getTokenDocument({
            x: placement.x,
            y: placement.y,
            rotation: placement.rotation ?? 0,
            hidden: Boolean(encounter.timing.autoRevealToken)
          });
          tokenData = typeof doc?.toObject === "function" ? doc.toObject() : doc;
        } catch {
          tokenData = null;
        }
      }

      if (!tokenData) {
        tokenData = {
          name: actor?.name || encounter.narrative.title || encounter.name,
          actorId: actor?.id ?? "",
          x: placement.x,
          y: placement.y,
          rotation: placement.rotation ?? 0,
          hidden: Boolean(encounter.timing.autoRevealToken),
          width: actor?.prototypeToken?.width ?? 1,
          height: actor?.prototypeToken?.height ?? 1,
          texture: {
            src:
              actor?.prototypeToken?.texture?.src ||
              actor?.img ||
              encounter.look.artPath ||
              "icons/svg/skull.svg"
          }
        };
      }

      const created = await scene.createEmbeddedDocuments("Token", [tokenData]);
      const createdDoc = created?.[0] ?? null;
      const spawnedToken = globalThis.canvas?.tokens?.get?.(createdDoc?.id) ?? createdDoc;

      if (createdDoc?.id) {
        encounter.bossTokenId = createdDoc.id;
        if (scene.id) {
          encounter.sceneId = scene.id;
        }
        const stored = this.getEncounter(encounter.id);
        if (stored) {
          await this.saveEncounter({
            ...stored,
            bossTokenId: encounter.bossTokenId,
            sceneId: encounter.sceneId
          });
        }
      }

      return {
        token: spawnedToken,
        actor: spawnedToken?.actor ?? createdDoc?.actor ?? actor,
        spawnCoords: placement
      };
    }

    return { token, actor, spawnCoords: placement };
  }

  async _playBossArrivalReveal() {
    if (!this.runtime.encounter || this.runtime.arrivalPlayed) return;
    this.runtime.arrivalPlayed = true;

    const enc = this.runtime.encounter;
    const tokenCoords = this._getTokenCoords(this.runtime.bossToken);
    const x = this.runtime.spawnCoords?.centerX ?? tokenCoords.x;
    const y = this.runtime.spawnCoords?.centerY ?? tokenCoords.y;

    if (Number.isFinite(x) && Number.isFinite(y) && typeof globalThis.canvas?.animatePan === "function") {
      try {
        await globalThis.canvas.animatePan({ x, y, duration: 500 });
      } catch (err) {
        console.warn("[boss-encounter] Camera pan failed:", err);
      }
    }

    if (enc.effects.arrivalPreset || enc.effects.arrivalWebm) {
      const fxParams = {
        category: "arrival",
        presetId: enc.effects.arrivalPreset,
        tokenId: enc.bossTokenId,
        x,
        y,
        intensity: enc.look.effectIntensity,
        webmPath: enc.effects.arrivalWebm
      };
      await this.fx.playEffect(fxParams);
      this._broadcast(SOCKET_EVENTS.PLAY_FX, fxParams);
    }

    const arrivalPreset = enc.effects.arrivalPreset ? getPresetById(enc.effects.arrivalPreset) : null;
    await this._triggerSfx("arrival", {
      customSrc: enc.audio.arrivalSfx,
      style: arrivalPreset?.shaderType || "default"
    });

    if (enc.look.screenShake && enc.look.screenShake !== "none") {
      this.fx.triggerScreenShake(enc.look.screenShake);
      this._broadcast(SOCKET_EVENTS.SCREEN_SHAKE, { level: enc.look.screenShake });
    }

    if (enc.timing.autoRevealToken && this.runtime.bossToken?.document?.hidden && !this.runtime.previewOnly) {
      const delayMs = Number(enc.timing.revealDelayMs ?? 0);
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
      if (this.runtime.bossToken?.document?.hidden) {
        this._triggeringLock = true;
        try {
          if (typeof this.runtime.bossToken.document.update === "function") {
            await this.runtime.bossToken.document.update({ hidden: false });
          } else {
            this.runtime.bossToken.document.hidden = false;
          }
        } catch (err) {
          console.warn("[boss-encounter] Failed to auto-reveal boss token:", err);
        } finally {
          this._triggeringLock = false;
        }
      }
    }

    if (!this.runtime.previewOnly) {
      await this._ensureFoundryCombat(enc);
    }
  }

  async startEncounter(
    encounterOrId,
    {
      previewOnly = false,
      actor = null,
      token = null,
      participants = null,
      forcePlacement = false,
      placementCoords = null,
      skipInitiativeStage = false
    } = {}
  ) {
    const raw = typeof encounterOrId === "string" ? this.getEncounter(encounterOrId) : encounterOrId;
    if (!raw) throw new Error("Cannot start encounter: encounter not found.");

    const encounter = normalizeEncounter(raw);
    let resolved = await this._resolveBossActorAndToken(encounter, actor, token);

    const mode = encounter.timing?.placementMode || "if-missing";
    const needsPlacement = Boolean(forcePlacement) || mode === "always" || (!resolved.token && mode === "if-missing");

    if (needsPlacement && !placementCoords && typeof this.fx?.promptTokenPlacement === "function") {
      const proto = resolved.actor?.prototypeToken;
      const widthUnits = proto?.width ?? 1;
      const heightUnits = proto?.height ?? 1;
      const img = proto?.texture?.src || resolved.actor?.img || encounter.look.artPath || "";
      const picked = await this.fx.promptTokenPlacement({
        name: encounter.narrative.title || resolved.actor?.name || encounter.name,
        img,
        widthUnits,
        heightUnits,
        theme: encounter.look.theme,
        arrivalPresetId: encounter.effects.arrivalPreset
      });
      if (!picked || picked.cancelled) {
        return { cancelled: true, ...this.getState() };
      }
      placementCoords = picked;
    }

    this._triggeringLock = true;
    try {
      this._resetRuntime();
      this.runtime.encounterId = encounter.id;
      this.runtime.encounter = encounter;
      this.runtime.previewOnly = Boolean(previewOnly);
      this.runtime.skipInitiativeStage = Boolean(skipInitiativeStage);

      if (placementCoords) {
        const placed = await this._spawnOrPositionBossToken(encounter, {
          actor: resolved.actor,
          token: resolved.token,
          placement: placementCoords,
          previewOnly: this.runtime.previewOnly
        });
        resolved = { actor: placed.actor, token: placed.token };
        this.runtime.spawnCoords = placed.spawnCoords ?? placementCoords;
      }

      this.runtime.bossActor = resolved.actor;
      this.runtime.bossToken = resolved.token;

      if (!previewOnly) {
        await this._ensureFoundryCombat(encounter);
      }

      const customHpPath = getSetting(SETTINGS_KEYS.CUSTOM_HP_PATH, "");
      if (resolved.actor) {
        this.runtime.hp = this.adapter.getActorHp(resolved.actor, customHpPath);
      } else {
        this.runtime.hp = { value: 100, max: 100, temp: 0, percent: 100 };
      }

      const legCfg = encounter.legendary ?? {};
      const legRes = this.adapter.getLegendaryResources(resolved.actor, {
        actionsMax: legCfg.actionsMax ?? 3,
        resistancesMax: legCfg.resistancesMax ?? 3,
        syncFrom5e: legCfg.syncFrom5e !== false
      });
      this.runtime.legendary = {
        enabled: Boolean(legCfg.enabled),
        actions: { ...legRes.actions },
        resistances: { ...legRes.resistances },
        showOnBossBar: legCfg.showOnBossBar !== false,
        lairActionEnabled: Boolean(legCfg.lairActionEnabled),
        lairInitiative: Number(legCfg.lairInitiative ?? 20),
        lairTriggeredRound: 0,
        lastTurnKey: ""
      };

      if (encounter.timing.introDurationMs > 0 || encounter.narrative.title || encounter.look.artPath) {
        this.runtime.status = ENCOUNTER_STATES.INTRO;
        this.audio.setVolume(encounter.audio.volume);

        if (encounter.audio.introTrack) {
          await this.audio.playTrack(encounter.audio.introTrack, {
            loop: true,
            volume: encounter.audio.volume,
            fadeMs: encounter.audio.fadeMs
          });
        }
        await this._triggerSfx("intro", { style: encounter.look.theme || "default" });

        const introPayload = {
          encounter,
          previewOnly: this.runtime.previewOnly
        };

        this._broadcast(SOCKET_EVENTS.START_INTRO, introPayload);
        await this.overlays.showIntro(encounter, {
          previewOnly: this.runtime.previewOnly,
          onComplete: () => {
            if (this.runtime.status === ENCOUNTER_STATES.INTRO) {
              this.advanceFromIntro({
                participants,
                skipInitiativeStage: this.runtime.skipInitiativeStage
              });
            }
          }
        });

        if (!previewOnly) {
          await this._persistRuntimeState();
        }
        return this.getState();
      }

      return this.advanceFromIntro({
        participants,
        skipInitiativeStage: this.runtime.skipInitiativeStage
      });
    } finally {
      this._triggeringLock = false;
    }
  }

  async advanceFromIntro({ participants = null, skipInitiativeStage = this.runtime.skipInitiativeStage } = {}) {
    if (!this.runtime.encounter) return this.getState();
    const enc = this.runtime.encounter;

    await this._playBossArrivalReveal();

    if (!skipInitiativeStage && enc.combat.initiativeMode === "stage" && enc.combat.showInitiativeHandoff) {
      return this.showInitiativeStage({ participants });
    }
    return this.beginCombat();
  }

  _extractOwnerUserIds(actor) {
    if (!actor || typeof actor !== "object") return [];
    const users = Array.from(globalThis.game?.users ?? []);
    const ownerIds = [];
    for (const u of users) {
      if (!u?.id || u.isGM) continue;
      let isOwner = false;
      try {
        if (typeof actor.testUserPermission === "function") {
          isOwner = Boolean(actor.testUserPermission(u, "OWNER"));
        } else {
          const level = Number(actor.ownership?.[u.id] ?? actor.ownership?.default ?? 0);
          isOwner = level >= 3;
        }
      } catch {
        isOwner = false;
      }
      if (isOwner) ownerIds.push(u.id);
    }
    return ownerIds;
  }

  _collectInitiativeParticipants(encounter) {
    const participants = [];
    const seenIds = new Set();

    const addParticipant = (
      id,
      name,
      actor,
      { isBoss = false, isNpc = false, img = "", tokenId = "" } = {}
    ) => {
      if (!id || seenIds.has(id)) return;
      seenIds.add(id);
      participants.push({
        id,
        name: name || "Combatant",
        actorUuid: actor?.uuid ?? "",
        actorId: actor?.id ?? "",
        tokenId: tokenId || id,
        img: img || actor?.img || "",
        formula: this.adapter.getActorInitiativeFormula(actor),
        initiative: null,
        isBoss,
        isNpc,
        selected: isBoss || isNpc,
        ownerUserIds: this._extractOwnerUserIds(actor),
        lastDie: null,
        lastBreakdown: "",
        rolled: false
      });
    };

    const bossActor = this.runtime.bossActor;
    const bossToken = this.runtime.bossToken;
    const resolvedBossTokenId = bossToken?.id || encounter.bossTokenId || "";
    addParticipant(
      resolvedBossTokenId || encounter.bossActorUuid || "boss",
      encounter.narrative.title || bossActor?.name || encounter.name,
      bossActor,
      {
        isBoss: true,
        isNpc: true,
        tokenId: resolvedBossTokenId,
        img: bossToken?.document?.texture?.src || bossActor?.img || encounter.look.artPath
      }
    );

    const tokens = globalThis.canvas?.tokens?.placeables ?? [];
    for (const tokenId of encounter.combat.selectedMonsterTokenIds ?? []) {
      const tok = tokens.find((t) => t.id === tokenId);
      addParticipant(
        tokenId,
        tok?.name || tok?.actor?.name || `Monster ${tokenId}`,
        tok?.actor ?? null,
        {
          isBoss: false,
          isNpc: true,
          tokenId,
          img: tok?.document?.texture?.src || tok?.actor?.img || ""
        }
      );
    }

    const combatants = globalThis.game?.combat?.combatants ?? [];
    for (const combatant of combatants) {
      const actor = combatant.actor;
      const isPlayer = Boolean(actor?.hasPlayerOwner);
      if (isPlayer) {
        addParticipant(
          combatant.tokenId || combatant.id,
          combatant.name || actor?.name,
          actor,
          {
            isBoss: false,
            isNpc: false,
            tokenId: combatant.tokenId || "",
            img: combatant.img || actor?.img || ""
          }
        );
      }
    }

    for (const tok of tokens) {
      const actor = tok.actor;
      const isPlayer = Boolean(actor?.hasPlayerOwner);
      const isHidden = Boolean(tok.document?.hidden);
      if (isPlayer && !isHidden) {
        addParticipant(
          tok.id,
          tok.name || actor?.name,
          actor,
          {
            isBoss: false,
            isNpc: false,
            tokenId: tok.id,
            img: tok.document?.texture?.src || actor?.img || ""
          }
        );
      }
    }

    return participants;
  }

  async showInitiativeStage({ participants = null } = {}) {
    if (!this.runtime.encounter) return this.getState();
    const enc = this.runtime.encounter;

    this.runtime.status = ENCOUNTER_STATES.INITIATIVE;
    this.runtime.initiative = {
      mode: enc.combat.initiativeMode,
      publicMonsterRolls: enc.combat.publicMonsterRolls,
      lastRoll: null,
      lastRollDie: null,
      lastRollBreakdown: "",
      lastRolledId: null,
      lastRollMode: "normal",
      lastRollSeq: 0,
      participants: Array.isArray(participants)
        ? participants.map((p) => ({
            initiative: null,
            rolled: false,
            formula: "1d20",
            actorId: "",
            tokenId: p.tokenId ?? p.id ?? "",
            selected: Boolean(p.isBoss || p.isNpc),
            ownerUserIds: Array.isArray(p.ownerUserIds) ? [...p.ownerUserIds] : [],
            lastDie: null,
            lastBreakdown: "",
            ...p
          }))
        : this._collectInitiativeParticipants(enc)
    };

    const stageState = this._getClientInitiativeView();
    this._broadcast(SOCKET_EVENTS.SHOW_INITIATIVE, stageState);

    await this.overlays.showInitiativeStage(stageState, {
      isGM: Boolean(globalThis.game?.user?.isGM ?? true),
      onRoll: (arg1, arg2) => this._handleStageRoll(arg1, arg2),
      onRollNpcs: (arg) => this.rollSelectedNpcs(arg),
      onTogglePublic: (val) => this.togglePublicMonsterRolls(val),
      onBeginCombat: () => this.beginCombat()
    });

    return this.getState();
  }

  async _handleStageRoll(arg1, arg2 = {}) {
    if (!this.runtime.encounter) return null;

    let participantId = null;
    let rollMode = "normal";
    let manualValue = null;
    let actor = null;
    let rollFn = null;

    if (arg1 && typeof arg1 === "object" && !Array.isArray(arg1)) {
      participantId = arg1.participantId ?? arg1.combatantId ?? arg1.id ?? null;
      rollMode = arg1.rollMode
        ?? arg1.mode
        ?? (arg1.advantage ? "advantage" : arg1.disadvantage ? "disadvantage" : "normal");
      manualValue = arg1.manualValue ?? null;
      actor = arg1.actor ?? null;
      rollFn = arg1.rollFn ?? null;
    } else {
      participantId = arg1 ?? null;
      const opts = (arg2 && typeof arg2 === "object") ? arg2 : {};
      rollMode = opts.rollMode
        ?? opts.mode
        ?? (opts.advantage ? "advantage" : opts.disadvantage ? "disadvantage" : "normal");
      manualValue = opts.manualValue ?? null;
      actor = opts.actor ?? null;
      rollFn = opts.rollFn ?? null;
    }

    if (!participantId) {
      const list = this.runtime.initiative.participants ?? [];
      const isGM = Boolean(globalThis.game?.user?.isGM ?? true);
      if (isGM) {
        participantId = (list.find((p) => p.isBoss) ?? list[0])?.id ?? null;
      } else {
        const userId = globalThis.game?.user?.id ?? "";
        participantId = list.find(
          (p) => Array.isArray(p.ownerUserIds) && userId && p.ownerUserIds.includes(userId)
        )?.id ?? null;
      }
    }

    if (!participantId) return null;
    return this.rollInitiativeParticipant(participantId, { rollMode, manualValue, actor, rollFn });
  }

  _getClientInitiativeView() {
    const isGM = Boolean(globalThis.game?.user?.isGM ?? true);
    const {
      mode,
      publicMonsterRolls,
      participants,
      lastRoll = null,
      lastRollDie = null,
      lastRollBreakdown = "",
      lastRolledId = null,
      lastRollMode = "normal",
      lastRollSeq = 0
    } = this.runtime.initiative;
    const sorted = [...participants].sort((a, b) => (b.initiative ?? -999) - (a.initiative ?? -999));

    const lastRolledParticipant = lastRolledId
      ? participants.find((p) => p.id === lastRolledId)
      : null;
    const hideLastNpcRoll = Boolean(!isGM && lastRolledParticipant?.isNpc && !publicMonsterRolls);

    return {
      mode,
      publicMonsterRolls,
      title: this.runtime.encounter?.narrative?.title || this.runtime.encounter?.name || "Boss Encounter",
      theme: this.runtime.encounter?.look?.theme ?? "ember",
      lastRoll: hideLastNpcRoll ? null : lastRoll,
      lastRollDie: hideLastNpcRoll ? null : lastRollDie,
      lastRollBreakdown: hideLastNpcRoll ? "" : lastRollBreakdown,
      lastRolledId: hideLastNpcRoll ? null : lastRolledId,
      lastRollMode,
      lastRollSeq,
      participants: sorted.map((p) => {
        if (!isGM && p.isNpc && !publicMonsterRolls) {
          return { ...p, initiative: p.rolled ? "?" : null, lastDie: null, lastBreakdown: "" };
        }
        return { ...p };
      })
    };
  }

  _resolveParticipant(participantId) {
    const list = this.runtime.initiative.participants ?? [];
    if (participantId) {
      return (
        list.find((p) => p.id === participantId)
        ?? list.find((p) => p.tokenId && p.tokenId === participantId)
        ?? list.find((p) => p.actorUuid && p.actorUuid === participantId)
        ?? list.find((p) => p.actorId && p.actorId === participantId)
        ?? null
      );
    }
    if (globalThis.game?.user?.isGM ?? true) {
      return list.find((p) => p.isBoss) ?? list[0] ?? null;
    }
    return null;
  }

  _resolveParticipantActor(participant, explicitActor = null) {
    if (explicitActor) return explicitActor;
    if (participant.isBoss && this.runtime.bossActor) return this.runtime.bossActor;
    const tokens = globalThis.canvas?.tokens?.placeables ?? [];
    if (participant.tokenId) {
      const tok = tokens.find((t) => t.id === participant.tokenId);
      if (tok?.actor) return tok.actor;
    }
    if (participant.actorId && globalThis.game?.actors?.get) {
      const a = globalThis.game.actors.get(participant.actorId);
      if (a) return a;
    }
    return null;
  }

  async _showDiceSoNiceRoll(roll, isNpc) {
    if (!this.runtime.encounter?.combat?.useDiceSoNice || !globalThis.game?.dice3d?.showForRoll) {
      return;
    }
    const restored = [];
    if (typeof globalThis.document !== "undefined") {
      try {
        const canvases = globalThis.document.querySelectorAll("#dice-box-canvas, .dice-box-canvas");
        for (const el of canvases) {
          restored.push([el, el.style.zIndex]);
          el.style.zIndex = "10050";
        }
      } catch {
        // Ignore DOM errors
      }
    }
    try {
      const showPublic = !isNpc || Boolean(this.runtime.initiative.publicMonsterRolls);
      await globalThis.game.dice3d.showForRoll(roll, globalThis.game.user, showPublic);
    } catch {
      // Ignore Dice So Nice errors
    } finally {
      for (const [el, prevZ] of restored) {
        try {
          el.style.zIndex = prevZ;
        } catch {
          // Ignore
        }
      }
    }
  }

  async rollInitiativeParticipant(
    participantId,
    { rollMode = "normal", manualValue = null, actor = null, rollFn = null } = {}
  ) {
    if (!this.runtime.encounter) return null;
    const normalizedMode = rollMode === "advantage" || rollMode === "disadvantage" ? rollMode : "normal";
    const participant = this._resolveParticipant(participantId);
    if (!participant) return null;

    const resolvedActor = this._resolveParticipantActor(participant, actor);
    let result;
    let rolls = [];
    let chosenDie = null;
    let breakdown = "";

    const hasManual =
      manualValue !== null &&
      manualValue !== undefined &&
      manualValue !== "" &&
      Number.isFinite(Number(manualValue));

    if (hasManual) {
      const total = Number(manualValue);
      chosenDie = Math.max(1, Math.min(20, Math.round(total)));
      rolls = [total];
      result = { total, rolls, chosen: chosenDie, formula: "manual" };
      breakdown = `${participant.name}: Manual = ${total}`;
    } else if (typeof rollFn === "function") {
      result = await rollFn(participant, normalizedMode);
      const total = Number(result?.total ?? 0);
      rolls = Array.isArray(result?.rolls) ? result.rolls.map(Number).filter(Number.isFinite) : [];
      chosenDie = Number.isFinite(Number(result?.chosen))
        ? Number(result.chosen)
        : (rolls[0] ?? Math.max(1, Math.min(20, Math.round(total))));
      const mod = total - chosenDie;
      const modText = mod > 0 ? ` + ${mod}` : mod < 0 ? ` - ${Math.abs(mod)}` : "";
      breakdown = rolls.length > 1
        ? `${participant.name}: d20 [${rolls.join(", ")}] -> ${chosenDie}${modText} = ${total}`
        : `${participant.name}: d20 (${chosenDie})${modText} = ${total}`;
    } else if (typeof globalThis.Roll === "function") {
      let formula =
        participant.formula ||
        (resolvedActor ? this.adapter.getActorInitiativeFormula(resolvedActor) : "1d20") ||
        "1d20";
      if (normalizedMode === "advantage" && /^1?d20\b/i.test(formula)) {
        formula = formula.replace(/^1?d20\b/i, "2d20kh");
      } else if (normalizedMode === "disadvantage" && /^1?d20\b/i.test(formula)) {
        formula = formula.replace(/^1?d20\b/i, "2d20kl");
      }

      try {
        const rollData = typeof resolvedActor?.getRollData === "function" ? resolvedActor.getRollData() : {};
        const roll = await new globalThis.Roll(formula, rollData).evaluate();
        await this._showDiceSoNiceRoll(roll, participant.isNpc);

        const total = Number(roll.total ?? 0);
        const firstDie = roll.dice?.[0];
        if (Array.isArray(firstDie?.results) && firstDie.results.length > 0) {
          rolls = firstDie.results.map((r) => Number(r.result)).filter(Number.isFinite);
          const kept = firstDie.results.find((r) => r.active !== false && !r.discarded) ?? firstDie.results[0];
          chosenDie = Number(kept?.result);
        }
        if (!Number.isFinite(chosenDie)) {
          chosenDie = rolls[0] ?? Math.max(1, Math.min(20, Math.round(total)));
        }
        const mod = total - chosenDie;
        const modText = mod > 0 ? ` + ${mod}` : mod < 0 ? ` - ${Math.abs(mod)}` : "";
        breakdown = rolls.length > 1
          ? `${participant.name}: d20 [${rolls.join(", ")}] -> ${chosenDie}${modText} = ${total}`
          : `${participant.name}: d20 (${chosenDie})${modText} = ${total}`;
        result = { total, rolls, chosen: chosenDie, formula };
      } catch (err) {
        console.warn(`[boss-encounter] Foundry Roll failed for "${formula}", using local fallback:`, err);
        result = evaluateInitiativeFormula(participant.formula, normalizedMode);
      }
    }

    if (!result) {
      result = evaluateInitiativeFormula(participant.formula, normalizedMode);
    }

    if (!breakdown) {
      const total = Number(result.total ?? 0);
      rolls = Array.isArray(result.rolls) ? result.rolls : [];
      chosenDie = Number.isFinite(Number(result.chosen))
        ? Number(result.chosen)
        : (rolls[0] ?? Math.max(1, Math.min(20, Math.round(total))));
      const mod = Number.isFinite(Number(result.mod)) ? Number(result.mod) : total - chosenDie;
      const modText = mod > 0 ? ` + ${mod}` : mod < 0 ? ` - ${Math.abs(mod)}` : "";
      breakdown = rolls.length > 1
        ? `${participant.name}: d20 [${rolls.join(", ")}] -> ${chosenDie}${modText} = ${total}`
        : `${participant.name}: d20 (${chosenDie})${modText} = ${total}`;
    }

    const dieFace = Math.max(1, Math.min(20, Math.round(Number(chosenDie) || 20)));
    participant.initiative = result.total;
    participant.rolled = true;
    participant.lastDie = dieFace;
    participant.lastBreakdown = breakdown;
    participant.rollMode = normalizedMode;

    this.runtime.initiative.lastRoll = result.total;
    this.runtime.initiative.lastRollDie = dieFace;
    this.runtime.initiative.lastRollBreakdown = breakdown;
    this.runtime.initiative.lastRolledId = participant.id;
    this.runtime.initiative.lastRollMode = normalizedMode;
    this.runtime.initiative.lastRollSeq = (this.runtime.initiative.lastRollSeq || 0) + 1;

    await this._triggerSfx("diceRoll");

    if (!this.runtime.previewOnly && (globalThis.game?.combat || this.runtime.foundryCombat)) {
      await this._syncInitiativeToFoundryCombat();
    }

    const view = this._getClientInitiativeView();
    this.overlays.updateInitiativeStage(view);
    this._broadcast(SOCKET_EVENTS.UPDATE_INITIATIVE, view);

    return { participant: { ...participant }, result };
  }

  async rollSelectedNpcs(optionsOrIds = {}) {
    let npcIds = null;
    let rollMode = "normal";
    let rollFn = null;
    let reroll = true;

    if (Array.isArray(optionsOrIds)) {
      npcIds = optionsOrIds;
    } else if (optionsOrIds && typeof optionsOrIds === "object") {
      npcIds = Array.isArray(optionsOrIds.npcIds) ? optionsOrIds.npcIds : null;
      rollMode = optionsOrIds.rollMode ?? optionsOrIds.mode ?? "normal";
      rollFn = optionsOrIds.rollFn ?? null;
      if (typeof optionsOrIds.reroll === "boolean") {
        reroll = optionsOrIds.reroll;
      }
    }

    const allNpcs = (this.runtime.initiative.participants ?? []).filter((p) => p.isNpc);
    let targets;
    if (npcIds && npcIds.length > 0) {
      const idSet = new Set(npcIds);
      targets = allNpcs.filter((p) => idSet.has(p.id) || (p.tokenId && idSet.has(p.tokenId)));
      if (!reroll) {
        targets = targets.filter((p) => !p.rolled);
      }
    } else {
      const unrolled = allNpcs.filter((p) => !p.rolled);
      targets = unrolled.length > 0 ? unrolled : (reroll ? allNpcs : []);
    }

    const results = [];
    for (const npc of targets) {
      const res = await this.rollInitiativeParticipant(npc.id, { rollMode, rollFn });
      if (res) results.push(res);
    }
    return results;
  }

  togglePublicMonsterRolls(value) {
    const next = value !== undefined ? Boolean(value) : !this.runtime.initiative.publicMonsterRolls;
    this.runtime.initiative.publicMonsterRolls = next;
    const view = this._getClientInitiativeView();
    this.overlays.updateInitiativeStage(view);
    this._broadcast(SOCKET_EVENTS.UPDATE_INITIATIVE, view);
    return next;
  }

  async beginCombat() {
    if (!this.runtime.encounter) return this.getState();
    const enc = this.runtime.encounter;

    this.overlays.hideInitiativeStage();
    this.runtime.status = ENCOUNTER_STATES.ACTIVE;

    if (!this.runtime.previewOnly) {
      const combat = await this._ensureFoundryCombat(enc);
      if (enc.combat.initiativeMode === "stage") {
        await this._syncInitiativeToFoundryCombat(combat);
      }
      if (
        enc.triggers?.autoStartFoundryCombat !== false &&
        combat &&
        !combat.started &&
        typeof combat.startCombat === "function"
      ) {
        this._triggeringLock = true;
        try {
          await combat.startCombat();
        } finally {
          this._triggeringLock = false;
        }
      }
    }

    if (enc.audio.combatTrack) {
      await this.audio.playTrack(enc.audio.combatTrack, {
        loop: true,
        volume: enc.audio.volume,
        fadeMs: enc.audio.fadeMs
      });
    }

    const terrainPreset = enc.effects.terrainPreset || "";
    if (terrainPreset) {
      const { x, y } = this._getTokenCoords(this.runtime.bossToken);
      const terrainParams = {
        presetId: terrainPreset,
        tokenId: enc.bossTokenId || this.runtime.bossToken?.id || "",
        x,
        y,
        intensity: enc.look.effectIntensity
      };
      await this.fx.setTerrain(terrainParams);
      this._broadcast(SOCKET_EVENTS.SET_TERRAIN, terrainParams);
    }

    await this._applySceneAtmosphere({
      darknessLevel: enc.effects.darknessLevel,
      weather: enc.effects.weather
    });

    const barState = this.buildBossBarState();
    const gmPanelState = this.buildGmPanelState();

    this._broadcast(SOCKET_EVENTS.BEGIN_COMBAT, {
      barState,
      encounterId: enc.id
    });

    if (enc.barAndPhases.showBar) {
      await this.overlays.showBossBar(barState);
    }

    await this.overlays.showGmPanel(gmPanelState, this._buildGmPanelCallbacks());
    if (!this.runtime.previewOnly) {
      await this._persistRuntimeState();
    }

    return this.getState();
  }

  async _syncInitiativeToFoundryCombat(combatOverride = null) {
    const combat = combatOverride ?? globalThis.game?.combat ?? this.runtime.foundryCombat;
    if (!combat) return;
    for (const p of this.runtime.initiative.participants) {
      if (p.initiative === null || p.initiative === undefined) continue;
      const combatant = combat.combatants?.find(
        (c) =>
          (p.tokenId && c.tokenId === p.tokenId) ||
          c.id === p.id ||
          (p.actorUuid && c.actor?.uuid === p.actorUuid) ||
          (p.actorId && c.actorId === p.actorId)
      );
      if (combatant && typeof combat.setInitiative === "function") {
        try {
          await combat.setInitiative(combatant.id, p.initiative);
        } catch (err) {
          console.warn(`[boss-encounter] Could not set initiative for ${p.name}:`, err);
        }
      }
    }
  }

  _buildGmPanelCallbacks() {
    return {
      onAdjustHp: (delta) => this.adjustBossHp(delta),
      onTriggerPhase: () => this.triggerPhase(),
      onPreviewTerrain: () => this.previewTerrain(),
      onClearTerrain: () => this.clearTerrain(),
      onTriggerMythic: () => this.triggerMythic(),
      onForceOutcome: (outcome) => this.triggerOutcome(outcome),
      onSummonReinforcement: (groupId) => this.summonReinforcement(groupId),
      onStopEncounter: () => this.stopEncounter(),
      onSetLegendaryAction: (val) => this.setLegendaryAction(val),
      onRechargeLegendaryActions: () => this.rechargeLegendaryActions(),
      onSetLegendaryResistance: (val) => this.setLegendaryResistance(val),
      onTriggerLairAction: () => this.triggerLairAction(),
      onTriggerTelegraph: (opts) => this.triggerTelegraph(opts),
      onClearTelegraphs: () => this.clearTelegraphs()
    };
  }

  // ---------------------------------------------------------------------------
  // HP Watching, Phases, Mythic State, Reinforcements, Outcomes
  // ---------------------------------------------------------------------------

  _phaseKey(isMythic, phaseId) {
    return `${isMythic ? "mythic" : "base"}:${phaseId}`;
  }

  _getActivePhasesList() {
    if (!this.runtime.encounter) return [];
    const phases = this.runtime.isMythic
      ? this.runtime.encounter.barAndPhases.mythic.phases
      : this.runtime.encounter.barAndPhases.phases;
    return [...phases].sort((a, b) => b.hpPercent - a.hpPercent);
  }

  _getNextUntriggeredPhase() {
    const phases = this._getActivePhasesList();
    return phases.find(
      (phase) => !this.runtime.triggeredPhaseKeys.has(this._phaseKey(this.runtime.isMythic, phase.id))
    ) ?? null;
  }

  buildBossBarState() {
    const enc = this.runtime.encounter;
    const { hp, isMythic, activePhaseName, activePhaseSubtitle } = this.runtime;
    const activePhases = this._getActivePhasesList();
    return {
      encounterId: enc?.id ?? "",
      bossName: isMythic
        ? enc?.barAndPhases?.mythic?.name || enc?.narrative?.title || enc?.name
        : enc?.narrative?.title || enc?.name || "Boss",
      subtitle: activePhaseSubtitle || (isMythic ? enc?.barAndPhases?.mythic?.subtitle : enc?.narrative?.subtitle) || "",
      phaseName: activePhaseName,
      theme: enc?.look?.theme ?? "ember",
      portrait: isMythic && enc?.barAndPhases?.mythic?.newTokenImg
        ? enc.barAndPhases.mythic.newTokenImg
        : enc?.look?.artPath || this.runtime.bossToken?.document?.texture?.src || "",
      hp: { ...hp },
      showBar: enc?.barAndPhases?.showBar ?? true,
      showExactHpToPlayers: enc?.barAndPhases?.showExactHpToPlayers ?? false,
      showPercentage: enc?.barAndPhases?.showPercentage ?? true,
      isMythic,
      legendary: {
        enabled: Boolean(this.runtime.legendary.enabled),
        showOnBossBar: Boolean(this.runtime.legendary.showOnBossBar),
        actions: { ...this.runtime.legendary.actions },
        resistances: { ...this.runtime.legendary.resistances }
      },
      phases: activePhases.map((p) => ({
        id: p.id,
        name: p.name,
        hpPercent: p.hpPercent,
        triggered: this.runtime.triggeredPhaseKeys.has(this._phaseKey(isMythic, p.id))
      }))
    };
  }

  buildGmPanelState() {
    const enc = this.runtime.encounter;
    const nextPhase = this._getNextUntriggeredPhase();
    return {
      status: this.runtime.status,
      bossName: enc?.narrative?.title || enc?.name || "Boss",
      theme: enc?.look?.theme ?? "ember",
      isMythic: this.runtime.isMythic,
      mythicEnabled: Boolean(enc?.barAndPhases?.mythic?.enabled),
      activePhaseName: this.runtime.activePhaseName,
      hp: { ...this.runtime.hp },
      nextPhase: nextPhase ? { ...nextPhase } : null,
      legendary: {
        enabled: Boolean(this.runtime.legendary.enabled),
        lairActionEnabled: Boolean(this.runtime.legendary.lairActionEnabled),
        lairInitiative: Number(this.runtime.legendary.lairInitiative ?? 20),
        lairTitle: enc?.legendary?.lairTitle || "Lair Action",
        actions: { ...this.runtime.legendary.actions },
        resistances: { ...this.runtime.legendary.resistances }
      },
      reinforcements: (enc?.combat?.reinforcements ?? []).map((g) => ({
        ...g,
        revealed: g.revealed || this.runtime.activeReinforcementIds.has(g.id)
      }))
    };
  }

  _changedTouchesHp(changed, customPath = "") {
    if (!changed || typeof changed !== "object") return false;
    if (
      changed.system?.attributes?.hp !== undefined ||
      changed.system?.attributes?.pv !== undefined ||
      changed.system?.hp !== undefined ||
      changed.system?.health !== undefined ||
      changed.system?.resources?.hp !== undefined ||
      changed.data?.attributes?.hp !== undefined
    ) {
      return true;
    }
    if (customPath && typeof customPath === "string") {
      const parts = customPath.trim().split(".");
      let cur = changed;
      for (const p of parts) {
        if (!cur || typeof cur !== "object" || !(p in cur)) {
          cur = undefined;
          break;
        }
        cur = cur[p];
      }
      if (cur !== undefined) return true;
    }
    return false;
  }

  async handleCombatStart(combat) {
    if (this._triggeringLock || this.runtime.status !== ENCOUNTER_STATES.IDLE) return null;
    const combatants = Array.from(combat?.combatants ?? []);
    for (const c of combatants) {
      const actor = c?.actor ?? null;
      if (actor?.hasPlayerOwner) continue;
      const enc = this.findEncounterForBoss({
        tokenId: c?.tokenId ?? "",
        actorUuid: actor?.uuid ?? "",
        actorId: c?.actorId ?? actor?.id ?? ""
      });
      if (enc && enc.triggers?.onCombatStart === true) {
        const token = globalThis.canvas?.tokens?.get?.(c.tokenId) ?? null;
        return this.startEncounter(enc, {
          previewOnly: false,
          skipInitiativeStage: true,
          actor,
          token
        });
      }
    }
    return null;
  }

  async handleTokenUpdate(tokenDoc, changed = {}, _options = {}) {
    if (!tokenDoc) return null;

    // Active encounter: Terrain follows Boss when Boss token moves
    if (
      this.runtime.encounter &&
      (this.runtime.status === ENCOUNTER_STATES.ACTIVE || this.runtime.status === ENCOUNTER_STATES.MYTHIC)
    ) {
      const enc = this.runtime.encounter;
      const isBossToken =
        (enc.bossTokenId && tokenDoc.id === enc.bossTokenId) ||
        (this.runtime.bossToken?.id && tokenDoc.id === this.runtime.bossToken.id);
      if (
        enc.effects?.terrainFollowsBoss !== false &&
        isBossToken &&
        ("x" in changed || "y" in changed)
      ) {
        const gridSize = globalThis.canvas?.grid?.size ?? 100;
        const placeable = globalThis.canvas?.tokens?.get?.(tokenDoc.id);
        const x = Number.isFinite(changed.x)
          ? changed.x + ((tokenDoc.width ?? 1) * gridSize) / 2
          : (placeable?.center?.x ?? (tokenDoc.x ?? 0) + ((tokenDoc.width ?? 1) * gridSize) / 2);
        const y = Number.isFinite(changed.y)
          ? changed.y + ((tokenDoc.height ?? 1) * gridSize) / 2
          : (placeable?.center?.y ?? (tokenDoc.y ?? 0) + ((tokenDoc.height ?? 1) * gridSize) / 2);
        this.fx.moveTerrain?.({ x, y, tokenId: tokenDoc.id });
        this._broadcast(SOCKET_EVENTS.MOVE_TERRAIN, { x, y, tokenId: tokenDoc.id });
        return { x, y, tokenId: tokenDoc.id };
      }
      return null;
    }

    if (this._triggeringLock || this.runtime.status !== ENCOUNTER_STATES.IDLE) return null;

    const actor = tokenDoc.actor ?? null;

    // 1. Boss Token Reveal Trigger
    if (changed.hidden === false && !actor?.hasPlayerOwner) {
      const enc = this.findEncounterForBoss({
        tokenId: tokenDoc.id ?? "",
        actorUuid: actor?.uuid ?? "",
        actorId: tokenDoc.actorId ?? actor?.id ?? ""
      });
      if (enc && enc.triggers?.onTokenReveal === true) {
        const token = globalThis.canvas?.tokens?.get?.(tokenDoc.id) ?? tokenDoc;
        return this.startEncounter(enc, {
          previewOnly: false,
          actor,
          token
        });
      }
    }

    // 2. Scene Region Entry Trigger (player tokens only)
    if ((changed.x !== undefined || changed.y !== undefined) && Boolean(actor?.hasPlayerOwner)) {
      const gridSize = globalThis.canvas?.grid?.size ?? 100;
      const tx = changed.x ?? tokenDoc.x ?? 0;
      const ty = changed.y ?? tokenDoc.y ?? 0;
      const tw = (tokenDoc.width ?? 1) * gridSize;
      const th = (tokenDoc.height ?? 1) * gridSize;
      const point = {
        x: tx + tw / 2,
        y: ty + th / 2,
        elevation: changed.elevation ?? tokenDoc.elevation ?? 0
      };

      const encounters = this.listEncounters();
      for (const enc of encounters) {
        const regionId = enc.triggers?.sceneRegionId;
        if (!regionId || this._firedRegionTriggers.has(enc.id)) continue;
        const region =
          tokenDoc.parent?.regions?.get?.(regionId) ??
          globalThis.canvas?.scene?.regions?.get?.(regionId) ??
          null;
        if (region && typeof region.testPoint === "function" && region.testPoint(point)) {
          this._firedRegionTriggers.add(enc.id);
          return this.startEncounter(enc, { previewOnly: false });
        }
      }
    }

    return null;
  }

  async triggerBoss(encounterOrId, options = {}) {
    const enc = typeof encounterOrId === "string" ? this.getEncounter(encounterOrId) : encounterOrId;
    if (!enc) throw new Error(`Encounter "${encounterOrId}" not found.`);
    return this.startEncounter(enc, { previewOnly: false, ...options });
  }

  async createTriggerMacro(encounterId) {
    const enc = this.getEncounter(encounterId);
    if (!enc) throw new Error(`Encounter "${encounterId}" not found.`);

    const MacroClass = globalThis.Macro;
    if (typeof MacroClass?.create !== "function") {
      return null;
    }

    const command = `const api = game.modules.get("${MODULE_ID}")?.api;\nif (api?.triggerBoss) {\n  await api.triggerBoss("${enc.id}");\n}`;
    const macro = await MacroClass.create({
      name: `Chefão: ${enc.narrative?.title || enc.name}`,
      type: "script",
      img: enc.look?.artPath || "icons/svg/skull.svg",
      command,
      flags: { [MODULE_ID]: { encounterId: enc.id } }
    });

    if (macro && typeof globalThis.game?.user?.assignHotbarMacro === "function") {
      const hotbar = globalThis.game.user.hotbar ?? {};
      let targetSlot = 1;
      for (let slot = 1; slot <= 10; slot++) {
        if (!hotbar[slot]) {
          targetSlot = slot;
          break;
        }
      }
      await globalThis.game.user.assignHotbarMacro(macro, targetSlot);
    }

    return macro;
  }

  async handleActorUpdate(actor, changed = {}, _options = {}) {
    if (this.runtime.status === ENCOUNTER_STATES.IDLE) {
      if (this._triggeringLock || !actor || actor.hasPlayerOwner) return null;
      const enc = this.findEncounterForBoss({
        tokenId: actor?.token?.id ?? actor?.parent?.id ?? "",
        actorUuid: actor?.uuid ?? "",
        actorId: actor?.id ?? ""
      });
      if (!enc || enc.triggers?.onFirstDamage !== true) return null;

      const customHpPath = getSetting(SETTINGS_KEYS.CUSTOM_HP_PATH, "");
      const hp = this.adapter.getActorHp(actor, customHpPath);
      const damaged = this._changedTouchesHp(changed, customHpPath) || (hp.max > 0 && hp.value < hp.max);
      if (!damaged) return null;

      const token = globalThis.canvas?.tokens?.get?.(enc.bossTokenId) ?? null;
      return this.startEncounter(enc, { previewOnly: false, actor, token });
    }

    if (!this.runtime.encounter) return null;
    if (
      this.runtime.status !== ENCOUNTER_STATES.ACTIVE &&
      this.runtime.status !== ENCOUNTER_STATES.MYTHIC
    ) {
      return null;
    }

    const enc = this.runtime.encounter;
    const updatedTokenId = actor?.token?.id ?? actor?.parent?.id ?? "";
    if (enc.bossTokenId && updatedTokenId && updatedTokenId !== enc.bossTokenId) {
      return null;
    }

    const baseBossActorId = enc.bossActorUuid ? enc.bossActorUuid.split(".").pop() : "";
    const isTrackedBoss =
      actor === this.runtime.bossActor ||
      (enc.bossActorUuid && actor?.uuid === enc.bossActorUuid) ||
      (this.runtime.bossActor?.id &&
        actor?.id === this.runtime.bossActor.id &&
        (!enc.bossTokenId || !updatedTokenId || updatedTokenId === enc.bossTokenId)) ||
      (!enc.bossTokenId && baseBossActorId && actor?.id === baseBossActorId);

    if (!isTrackedBoss) return null;

    this.runtime.bossActor = actor;
    const encLeg = enc.legendary ?? {};
    if (encLeg.enabled && encLeg.syncFrom5e !== false) {
      const legRes = this.adapter.getLegendaryResources(actor, {
        actionsMax: encLeg.actionsMax ?? 3,
        resistancesMax: encLeg.resistancesMax ?? 3,
        syncFrom5e: true
      });
      if (legRes.synced) {
        this.runtime.legendary.actions = { ...legRes.actions };
        this.runtime.legendary.resistances = { ...legRes.resistances };
      }
    }
    const customHpPath = getSetting(SETTINGS_KEYS.CUSTOM_HP_PATH, "");
    const hp = this.adapter.getActorHp(actor, customHpPath);
    return this.processHpUpdate(hp, { actor });
  }

  _syncLegendaryUi() {
    const barState = this.buildBossBarState();
    this.overlays.updateBossBar(barState);
    this.overlays.updateGmPanel(this.buildGmPanelState());
    this._broadcast(SOCKET_EVENTS.UPDATE_BOSS_BAR, barState);
  }

  async setLegendaryAction(value) {
    if (!this.runtime.encounter) return this.getState();
    const max = Math.max(0, Number(this.runtime.legendary.actions.max ?? 0));
    const clamped = Math.max(0, Math.min(max, Math.round(Number(value) || 0)));
    this.runtime.legendary.actions = { value: clamped, max };

    const enc = this.runtime.encounter;
    if (!this.runtime.previewOnly && this.runtime.bossActor && enc.legendary?.syncFrom5e !== false) {
      await this.adapter.setLegendaryResource(this.runtime.bossActor, "actions", clamped, {
        syncFrom5e: true
      });
    }
    this._syncLegendaryUi();
    return this.getState();
  }

  async adjustLegendaryAction(delta) {
    const cur = Number(this.runtime.legendary.actions.value ?? 0);
    return this.setLegendaryAction(cur + Number(delta || 0));
  }

  async rechargeLegendaryActions() {
    const max = Math.max(0, Number(this.runtime.legendary.actions.max ?? 0));
    return this.setLegendaryAction(max);
  }

  async setLegendaryResistance(value) {
    if (!this.runtime.encounter) return this.getState();
    const max = Math.max(0, Number(this.runtime.legendary.resistances.max ?? 0));
    const clamped = Math.max(0, Math.min(max, Math.round(Number(value) || 0)));
    this.runtime.legendary.resistances = { value: clamped, max };

    const enc = this.runtime.encounter;
    if (!this.runtime.previewOnly && this.runtime.bossActor && enc.legendary?.syncFrom5e !== false) {
      await this.adapter.setLegendaryResource(this.runtime.bossActor, "resistances", clamped, {
        syncFrom5e: true
      });
    }
    this._syncLegendaryUi();
    return this.getState();
  }

  async adjustLegendaryResistance(delta) {
    const cur = Number(this.runtime.legendary.resistances.value ?? 0);
    return this.setLegendaryResistance(cur + Number(delta || 0));
  }

  async triggerLairAction({ round = null } = {}) {
    if (!this.runtime.encounter) return null;
    const enc = this.runtime.encounter;
    const leg = enc.legendary ?? {};
    const targetRound = Number.isFinite(Number(round))
      ? Number(round)
      : Number(globalThis.game?.combat?.round ?? this.runtime.legendary.lairTriggeredRound + 1);
    this.runtime.legendary.lairTriggeredRound = Math.max(
      this.runtime.legendary.lairTriggeredRound,
      targetRound
    );

    const { x, y } = this._getTokenCoords(this.runtime.bossToken);
    const presetId = leg.lairEffectPreset || enc.effects.phaseDefaultPreset;
    if (presetId) {
      const fxParams = {
        category: "phase",
        presetId,
        tokenId: enc.bossTokenId,
        x,
        y,
        intensity: enc.look.effectIntensity
      };
      await this.fx.playEffect(fxParams);
      this._broadcast(SOCKET_EVENTS.PLAY_FX, fxParams);
    }

    const shake = enc.look.screenShake && enc.look.screenShake !== "none" ? "subtle" : "none";
    if (shake !== "none") {
      this.fx.triggerScreenShake(shake);
      this._broadcast(SOCKET_EVENTS.SCREEN_SHAKE, { level: shake });
    }

    const presetObj = presetId ? getPresetById(presetId) : null;
    await this._triggerSfx("lair", {
      customSrc: leg.lairSfx || "",
      style: presetObj?.shaderType || "default"
    });

    const lairData = {
      id: `lair-${targetRound}`,
      name: leg.lairTitle || "Lair Action",
      announcement: leg.lairSubtitle || "",
      theme: enc.look.theme,
      durationMs: enc.timing.phaseBannerMs,
      isLair: true
    };

    await this.overlays.announcePhase(lairData);
    this._broadcast(SOCKET_EVENTS.TRIGGER_LAIR_ACTION, { lairData });
    return lairData;
  }

  async handleCombatTurnChange(combat, prior = {}, current = {}) {
    if (!this.runtime.encounter) return null;
    if (
      this.runtime.status !== ENCOUNTER_STATES.ACTIVE &&
      this.runtime.status !== ENCOUNTER_STATES.MYTHIC
    ) {
      return null;
    }

    const enc = this.runtime.encounter;
    const curRound = Number(current?.round ?? combat?.round ?? 0);
    const curTurn = Number(current?.turn ?? combat?.turn ?? 0);
    const turnKey = `${curRound}:${curTurn}`;
    if (turnKey === this.runtime.legendary.lastTurnKey) return null;
    this.runtime.legendary.lastTurnKey = turnKey;

    const turns = Array.isArray(combat?.turns) ? combat.turns : [];
    const currentCombatant =
      (current?.combatantId && turns.find((c) => c.id === current.combatantId)) ??
      turns[curTurn] ??
      combat?.combatant ??
      null;
    const priorCombatant =
      (prior?.combatantId && turns.find((c) => c.id === prior.combatantId)) ??
      (prior?.turn !== undefined ? turns[Number(prior.turn)] : null) ??
      null;

    // 1. Auto-recharge Legendary Actions on Boss turn
    if (enc.legendary?.enabled && enc.legendary?.autoRechargeOnBossTurn !== false && currentCombatant) {
      const isBossTurn =
        (enc.bossTokenId && currentCombatant.tokenId === enc.bossTokenId) ||
        (enc.bossActorUuid && currentCombatant.actor?.uuid === enc.bossActorUuid) ||
        (this.runtime.bossActor && currentCombatant.actor === this.runtime.bossActor);
      if (isBossTurn) {
        await this.rechargeLegendaryActions();
      }
    }

    // 2. Auto-trigger Lair Action at configured initiative (default 20)
    if (
      enc.legendary?.lairActionEnabled &&
      curRound > 0 &&
      curRound > this.runtime.legendary.lairTriggeredRound
    ) {
      const lairInit = Number(enc.legendary.lairInitiative ?? 20);
      const priorInit = Number.isFinite(Number(priorCombatant?.initiative))
        ? Number(priorCombatant.initiative)
        : null;
      const curInit = Number.isFinite(Number(currentCombatant?.initiative))
        ? Number(currentCombatant.initiative)
        : null;

      const crossedWithinRound = priorInit !== null && curInit !== null && priorInit >= lairInit && curInit < lairInit;
      const newRoundBelowLair =
        (prior?.round !== undefined && curRound > Number(prior.round)) &&
        (curInit === null || curInit < lairInit);
      const roundStartBelowLair =
        priorInit === null && prior?.round === undefined && curTurn === 0 && curInit !== null && curInit < lairInit;

      if (crossedWithinRound || newRoundBelowLair || roundStartBelowLair) {
        await this.triggerLairAction({ round: curRound });
      }
    }

    return this.getState();
  }

  async adjustBossHp(delta, { actor = this.runtime.bossActor } = {}) {
    if (!this.runtime.encounter) return this.getState();

    const customHpPath = getSetting(SETTINGS_KEYS.CUSTOM_HP_PATH, "");
    let hp;
    if (actor && !this.runtime.previewOnly) {
      hp = await this.adapter.adjustActorHp(actor, delta, customHpPath);
    } else {
      const current = this.runtime.hp;
      const nextVal = Math.max(0, Math.min(current.max || Infinity, current.value + Number(delta || 0)));
      const percent = current.max > 0 ? Math.round((nextVal / current.max) * 10000) / 100 : 0;
      hp = { ...current, value: nextVal, percent };
    }

    return this.processHpUpdate(hp, { actor });
  }

  async processHpUpdate(hpInput, { actor = this.runtime.bossActor, token = this.runtime.bossToken } = {}) {
    if (!this.runtime.encounter) return this.getState();
    if (
      this.runtime.status !== ENCOUNTER_STATES.ACTIVE &&
      this.runtime.status !== ENCOUNTER_STATES.MYTHIC
    ) {
      return this.getState();
    }

    const value = Math.max(0, Number(hpInput?.value ?? 0));
    const max = Math.max(0, Number(hpInput?.max ?? this.runtime.hp.max ?? 0));
    const temp = Math.max(0, Number(hpInput?.temp ?? 0));
    const percent = Number.isFinite(Number(hpInput?.percent))
      ? Math.max(0, Math.min(100, Number(hpInput.percent)))
      : max > 0
        ? Math.max(0, Math.min(100, Math.round((value / max) * 10000) / 100))
        : 0;

    this.runtime.hp = { value, max, temp, percent };

    const barState = this.buildBossBarState();
    this.overlays.updateBossBar(barState);
    this.overlays.updateGmPanel(this.buildGmPanelState());
    this._broadcast(SOCKET_EVENTS.UPDATE_BOSS_BAR, barState);

    const enc = this.runtime.encounter;
    const mythic = enc.barAndPhases.mythic;

    if (value <= 0) {
      if (mythic.enabled && mythic.triggerAtZero !== false && !this.runtime.isMythic) {
        await this.triggerMythic({ actor, token });
      } else {
        await this.triggerOutcome("defeat", { bossDefeated: true, token });
      }
      return this.getState();
    }

    const phases = this._getActivePhasesList();
    const crossed = phases.filter((phase) => {
      const key = this._phaseKey(this.runtime.isMythic, phase.id);
      return !this.runtime.triggeredPhaseKeys.has(key) && percent <= phase.hpPercent;
    });

    for (const phase of crossed) {
      await this._activatePhase(phase, { actor, token });
    }

    if (!this.runtime.previewOnly) {
      await this._persistRuntimeState();
    }
    return this.getState();
  }

  async triggerPhase(phaseId = null, { actor = this.runtime.bossActor, token = this.runtime.bossToken } = {}) {
    if (!this.runtime.encounter) return null;
    const phases = this._getActivePhasesList();
    const target = phaseId
      ? phases.find((p) => p.id === phaseId)
      : this._getNextUntriggeredPhase();

    if (!target) return null;
    await this._activatePhase(target, { actor, token });
    return target;
  }

  async _activatePhase(phase, { token = this.runtime.bossToken } = {}) {
    const enc = this.runtime.encounter;
    const key = this._phaseKey(this.runtime.isMythic, phase.id);
    if (this.runtime.triggeredPhaseKeys.has(key)) return false;

    this.runtime.triggeredPhaseKeys.add(key);
    this.runtime.activePhaseId = phase.id;
    this.runtime.activePhaseName = phase.name;
    this.runtime.activePhaseSubtitle = phase.subtitle || "";

    const { x, y } = this._getTokenCoords(token);
    const presetId = phase.effectPreset || enc.effects.phaseDefaultPreset;

    if (presetId || phase.webmOverlay) {
      await this.fx.playEffect({
        category: "phase",
        presetId,
        tokenId: enc.bossTokenId,
        x,
        y,
        intensity: enc.look.effectIntensity,
        webmPath: phase.webmOverlay
      });
    }

    const resolvedTokenId = enc.bossTokenId || token?.id || this.runtime.bossToken?.id || "";

    if (phase.terrainPreset) {
      await this.fx.setTerrain({
        presetId: phase.terrainPreset,
        tokenId: resolvedTokenId,
        x,
        y,
        intensity: enc.look.effectIntensity
      });
    }

    if (enc.look.screenShake && enc.look.screenShake !== "none") {
      this.fx.triggerScreenShake(enc.look.screenShake);
    }

    const track = phase.audioTrack || enc.audio.phaseTrack;
    if (track) {
      await this.audio.playTrack(track, {
        loop: true,
        volume: enc.audio.volume,
        fadeMs: enc.audio.fadeMs
      });
    }

    const phasePresetObj = presetId ? getPresetById(presetId) : null;
    await this._triggerSfx("phase", {
      customSrc: enc.audio.phaseSfx,
      style: phasePresetObj?.shaderType || "default"
    });

    await this._applySceneAtmosphere({
      darknessLevel: phase.darknessLevel,
      weather: phase.weather
    });
    await this._focusCameraOnBoss();

    const phaseData = {
      ...phase,
      theme: enc.look.theme,
      durationMs: enc.timing.phaseBannerMs,
      isMythic: this.runtime.isMythic,
      tokenId: resolvedTokenId,
      x,
      y,
      intensity: enc.look.effectIntensity
    };

    const barState = this.buildBossBarState();
    this.overlays.updateBossBar(barState);
    this.overlays.updateGmPanel(this.buildGmPanelState());
    await this.overlays.announcePhase(phaseData);

    this._broadcast(SOCKET_EVENTS.TRIGGER_PHASE, { phaseData, barState });
    return true;
  }

  async triggerMythic({ actor = this.runtime.bossActor, token = this.runtime.bossToken } = {}) {
    if (!this.runtime.encounter || this.runtime.isMythic) return this.getState();

    const enc = this.runtime.encounter;
    const mythic = enc.barAndPhases.mythic;

    this.runtime.status = ENCOUNTER_STATES.MYTHIC;
    this.runtime.isMythic = true;
    this.runtime.mythicTriggered = true;
    this.runtime.activePhaseId = "mythic-awakening";
    this.runtime.activePhaseName = mythic.name;
    this.runtime.activePhaseSubtitle = mythic.subtitle;

    const newMax = Math.max(1, Number(mythic.newMaxHp || 200));
    const customHpPath = getSetting(SETTINGS_KEYS.CUSTOM_HP_PATH, "");

    let targetActor = actor;
    if (mythic.newActorUuid && typeof globalThis.fromUuid === "function" && !this.runtime.previewOnly) {
      try {
        const swapped = await globalThis.fromUuid(mythic.newActorUuid);
        if (swapped) {
          targetActor = swapped;
          this.runtime.bossActor = swapped;
        }
      } catch {
        // Keep existing actor if swap fails
      }
    }

    if (targetActor && !this.runtime.previewOnly) {
      if (typeof targetActor.update === "function") {
        const sysId = this.adapter.detectSystemId();
        const hpContainer = customHpPath || (sysId === "tormenta20" ? "system.attributes.pv" : "system.attributes.hp");
        await targetActor.update({
          [`${hpContainer}.max`]: newMax,
          [`${hpContainer}.value`]: newMax
        });
      } else {
        await this.adapter.setActorHp(targetActor, newMax, customHpPath);
      }

      if (mythic.refreshLegendaryActions5e) {
        await this.adapter.refreshLegendaryActions5e(targetActor);
      }
    } else if (targetActor && mythic.refreshLegendaryActions5e) {
      await this.adapter.refreshLegendaryActions5e(targetActor);
    }

    if (mythic.newTokenImg && token?.document && typeof token.document.update === "function" && !this.runtime.previewOnly) {
      try {
        await token.document.update({ "texture.src": mythic.newTokenImg });
      } catch (err) {
        console.warn("[boss-encounter] Could not update mythic token image:", err);
      }
    }

    this.runtime.hp = { value: newMax, max: newMax, temp: 0, percent: 100 };

    const { x, y } = this._getTokenCoords(token);
    if (mythic.arrivalPreset) {
      await this.fx.playEffect({
        category: "arrival",
        presetId: mythic.arrivalPreset,
        tokenId: enc.bossTokenId,
        x,
        y,
        intensity: enc.look.effectIntensity
      });
    }

    if (enc.look.screenShake && enc.look.screenShake !== "none") {
      this.fx.triggerScreenShake(enc.look.screenShake);
    }

    const mythicTrack = mythic.audioTrack || enc.audio.mythicTrack;
    if (mythicTrack) {
      await this.audio.playTrack(mythicTrack, {
        loop: true,
        volume: enc.audio.volume,
        fadeMs: enc.audio.fadeMs
      });
    }

    const mythicPresetObj = mythic.arrivalPreset ? getPresetById(mythic.arrivalPreset) : null;
    await this._triggerSfx("mythic", {
      customSrc: enc.audio.mythicSfx,
      style: mythicPresetObj?.shaderType || "default"
    });

    await this._applySceneAtmosphere({
      darknessLevel: mythic.darknessLevel,
      weather: mythic.weather
    });
    await this._focusCameraOnBoss({ scale: 1.25, duration: 750 });

    const barState = this.buildBossBarState();
    const gmPanelState = this.buildGmPanelState();
    const bannerPayload = {
      outcome: "mythic",
      title: mythic.name,
      subtitle: mythic.subtitle,
      theme: enc.look.theme,
      durationMs: enc.timing.phaseBannerMs
    };

    this.overlays.updateBossBar(barState);
    this.overlays.updateGmPanel(gmPanelState);
    await this.overlays.showEnding(bannerPayload);

    this._broadcast(SOCKET_EVENTS.TRIGGER_MYTHIC, {
      barState,
      banner: bannerPayload
    });

    if (!this.runtime.previewOnly) {
      await this._persistRuntimeState();
    }
    return this.getState();
  }

  async summonReinforcement(groupId, { scene = globalThis.canvas?.scene, combat = globalThis.game?.combat } = {}) {
    if (!this.runtime.encounter) return null;
    const group = this.runtime.encounter.combat.reinforcements.find((g) => g.id === groupId);
    if (!group) return null;

    group.revealed = true;
    this.runtime.activeReinforcementIds.add(group.id);

    if (!this.runtime.previewOnly && scene?.tokens) {
      const revealedTokens = [];
      for (const tokenId of group.tokenIds) {
        const tokenDoc = typeof scene.tokens.get === "function" ? scene.tokens.get(tokenId) : null;
        if (!tokenDoc) continue;
        if (typeof tokenDoc.update === "function") {
          await tokenDoc.update({ hidden: false });
        } else {
          tokenDoc.hidden = false;
        }
        revealedTokens.push(tokenDoc);

        const coords = this._getTokenCoords(tokenDoc);
        if (this.runtime.encounter.effects.arrivalPreset) {
          await this.fx.playEffect({
            category: "arrival",
            presetId: this.runtime.encounter.effects.arrivalPreset,
            tokenId,
            x: coords.x,
            y: coords.y,
            intensity: this.runtime.encounter.look.effectIntensity
          });
        }
      }

      if (combat && revealedTokens.length > 0 && typeof combat.createEmbeddedDocuments === "function") {
        const existingTokenIds = new Set((combat.combatants ?? []).map((c) => c.tokenId));
        const toAdd = revealedTokens
          .filter((t) => !existingTokenIds.has(t.id))
          .map((t) => ({
            tokenId: t.id,
            sceneId: scene.id,
            actorId: t.actorId
          }));
        if (toAdd.length > 0) {
          await combat.createEmbeddedDocuments("Combatant", toAdd);
        }
      }
    }

    await this._triggerSfx("reinforcements");
    this.overlays.updateGmPanel(this.buildGmPanelState());
    return { ...group };
  }

  async previewTerrain() {
    if (!this.runtime.encounter) return null;
    const enc = this.runtime.encounter;
    const presetId = enc.effects.terrainPreset || getDefaultTerrainForTheme(enc.look.theme);
    const { x, y } = this._getTokenCoords(this.runtime.bossToken);
    const terrainParams = {
      presetId,
      tokenId: enc.bossTokenId || this.runtime.bossToken?.id || "",
      x,
      y,
      intensity: enc.look.effectIntensity
    };
    const res = await this.fx.setTerrain(terrainParams);
    if (!this.runtime.previewOnly) {
      this._broadcast(SOCKET_EVENTS.SET_TERRAIN, terrainParams);
    }
    return res;
  }

  async clearTerrain() {
    await this.fx.clearTerrain();
    this._broadcast(SOCKET_EVENTS.CLEAR_TERRAIN, {});
  }

  async triggerTelegraph({
    shape = "circle",
    radius,
    angle = 60,
    direction,
    width,
    durationMs = 2600,
    label = "",
    color
  } = {}) {
    if (!this.runtime.encounter) return null;
    const enc = this.runtime.encounter;
    const tokenCoords = this._getTokenCoords(this.runtime.bossToken);
    const x = tokenCoords.x ?? this.runtime.spawnCoords?.centerX ?? 0;
    const y = tokenCoords.y ?? this.runtime.spawnCoords?.centerY ?? 0;
    const resolvedDirection =
      direction !== undefined && direction !== null
        ? direction
        : (this.runtime.bossToken?.document?.rotation ?? 0) + 90;
    const tokenId = enc.bossTokenId || this.runtime.bossToken?.id || "";

    const payload = {
      shape,
      tokenId,
      x,
      y,
      radius,
      angle,
      direction: resolvedDirection,
      width,
      durationMs,
      label,
      color
    };

    const handle = this.fx.playTelegraph?.(payload) ?? null;
    this._broadcast(SOCKET_EVENTS.PLAY_TELEGRAPH, payload);
    await this._triggerSfx("lair");
    return handle;
  }

  async clearTelegraphs() {
    this.fx.clearTelegraphs?.();
    this._broadcast(SOCKET_EVENTS.CLEAR_TELEGRAPHS, {});
  }

  _snapshotSceneAtmosphere() {
    if (this.runtime.sceneSnapshot) return;
    const scene = globalThis.canvas?.scene ?? null;
    if (!scene) return;
    this.runtime.sceneSnapshot = {
      sceneId: scene.id,
      darknessLevel: scene.environment?.darknessLevel ?? scene.darkness ?? 0,
      weather: scene.weather ?? ""
    };
  }

  async _applySceneAtmosphere({ darknessLevel = null, weather = "" } = {}) {
    if (this.runtime.previewOnly) return;
    const scene = globalThis.canvas?.scene ?? null;
    if (!scene || typeof scene.update !== "function") return;
    if (darknessLevel === null && !weather) return;

    this._snapshotSceneAtmosphere();
    const patch = {};
    if (darknessLevel !== null && Number.isFinite(Number(darknessLevel))) {
      const clamped = Math.min(1, Math.max(0, Number(darknessLevel)));
      if ("environment" in scene) {
        patch["environment.darknessLevel"] = clamped;
      } else {
        patch.darkness = clamped;
      }
    }
    if (weather) {
      patch.weather = weather;
    }
    if (Object.keys(patch).length === 0) return;

    try {
      await scene.update(patch);
    } catch (err) {
      console.warn("[boss-encounter] Could not apply scene atmosphere:", err);
    }
  }

  async _restoreSceneAtmosphere(snapshot) {
    if (!snapshot) return;
    const scene =
      globalThis.canvas?.scene?.id === snapshot.sceneId
        ? globalThis.canvas.scene
        : globalThis.game?.scenes?.get?.(snapshot.sceneId) ?? null;
    if (!scene || typeof scene.update !== "function") return;

    const patch = {};
    if ("environment" in scene) {
      patch["environment.darknessLevel"] = snapshot.darknessLevel ?? 0;
    } else {
      patch.darkness = snapshot.darknessLevel ?? 0;
    }
    patch.weather = snapshot.weather ?? "";

    try {
      await scene.update(patch);
    } catch (err) {
      console.warn("[boss-encounter] Could not restore scene atmosphere:", err);
    }
  }

  async _focusCameraOnBoss({ scale = 1.15, duration = 650 } = {}) {
    if (!this.runtime.encounter || this.runtime.encounter.effects?.cameraFocusOnPhase === false) return;
    const tokenCoords = this._getTokenCoords(this.runtime.bossToken);
    const x = tokenCoords.x ?? this.runtime.spawnCoords?.centerX;
    const y = tokenCoords.y ?? this.runtime.spawnCoords?.centerY;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;

    const payload = { x, y, scale, duration };
    this._broadcast(SOCKET_EVENTS.CAMERA_FOCUS, payload);
    if (!globalThis.canvas?.photosensitiveMode && typeof globalThis.canvas?.animatePan === "function") {
      try {
        await globalThis.canvas.animatePan(payload);
      } catch (err) {
        console.warn("[boss-encounter] Camera focus pan failed:", err);
      }
    }
  }

  async triggerOutcome(outcome = "victory", { bossDefeated = false, token = this.runtime.bossToken } = {}) {
    if (!this.runtime.encounter) return this.getState();
    const enc = this.runtime.encounter;

    this.runtime.status = ENCOUNTER_STATES.ENDED;
    this.runtime.outcome = outcome;

    const { x, y } = this._getTokenCoords(token);
    const isBossDefeatOutcome = bossDefeated || outcome === "victory";

    if (isBossDefeatOutcome && (enc.effects.defeatPreset || enc.effects.defeatWebm)) {
      await this.fx.playEffect({
        category: "defeat",
        presetId: enc.effects.defeatPreset,
        tokenId: enc.bossTokenId,
        x,
        y,
        intensity: enc.look.effectIntensity,
        webmPath: enc.effects.defeatWebm
      });
    }

    if (isBossDefeatOutcome && enc.audio.victoryTrack) {
      await this.audio.playTrack(enc.audio.victoryTrack, {
        loop: false,
        volume: enc.audio.volume,
        fadeMs: enc.audio.fadeMs
      });
    } else {
      await this.audio.stopAll({ fadeMs: enc.audio.fadeMs });
    }

    await this._triggerSfx(isBossDefeatOutcome ? "victory" : "defeat", {
      customSrc: enc.audio.defeatSfx
    });

    const title = bossDefeated
      ? enc.narrative.victoryTitle || enc.narrative.defeatTitle
      : outcome === "victory"
        ? enc.narrative.victoryTitle
        : enc.narrative.defeatTitle;

    const subtitle = bossDefeated
      ? enc.narrative.victorySubtitle || enc.narrative.defeatSubtitle
      : outcome === "victory"
        ? enc.narrative.victorySubtitle
        : enc.narrative.defeatSubtitle;

    const endingPayload = {
      outcome: isBossDefeatOutcome ? "victory" : outcome,
      title,
      subtitle,
      theme: enc.look.theme,
      durationMs: enc.timing.endingDurationMs
    };

    this.overlays.hideBossBar();
    this.overlays.updateGmPanel(this.buildGmPanelState());
    await this.overlays.showEnding(endingPayload);
    this._broadcast(SOCKET_EVENTS.SHOW_ENDING, endingPayload);

    if (!this.runtime.previewOnly) {
      await this._persistRuntimeState();
    }
    return this.getState();
  }

  async stopEncounter({ endFoundryCombat = true } = {}) {
    const wasPreview = this.runtime.previewOnly;
    const snapshot = this.runtime.sceneSnapshot;
    const fadeMs = this.runtime.encounter?.audio?.fadeMs ?? 500;
    const activeCombat =
      this.runtime.foundryCombat ??
      globalThis.game?.combat ??
      globalThis.game?.combats?.active ??
      null;

    await this.audio.stopAll({ fadeMs });
    await this.fx.clearAll();
    this.overlays.hideAll();
    this._resetRuntime();

    if (!wasPreview) {
      this.socket.emitAsGM(SOCKET_EVENTS.STOP_ENCOUNTER, {});
      await this.store.setActiveState(null);
      await this._restoreSceneAtmosphere(snapshot);

      if (endFoundryCombat && activeCombat) {
        const stillExists =
          !activeCombat.id ||
          !globalThis.game?.combats?.get ||
          Boolean(globalThis.game.combats.get(activeCombat.id));

        if (stillExists) {
          try {
            if (typeof activeCombat.delete === "function") {
              await activeCombat.delete();
            } else if (typeof activeCombat.endCombat === "function") {
              await activeCombat.endCombat();
            }
          } catch (err) {
            console.warn("[boss-encounter] Could not end Foundry Combat:", err);
          }
        }
      }
    }
    return this.getState();
  }

  async _persistRuntimeState() {
    if (this.runtime.previewOnly) return;
    await this.store.setActiveState({
      status: this.runtime.status,
      encounterId: this.runtime.encounterId,
      isMythic: this.runtime.isMythic,
      triggeredPhaseKeys: Array.from(this.runtime.triggeredPhaseKeys),
      hp: this.runtime.hp
    });
  }
}
