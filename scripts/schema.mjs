import {
  THEMES,
  LAYOUTS,
  SHAKE_LEVELS,
  INITIATIVE_MODES,
  PLACEMENT_MODES,
  MAX_PHASES
} from "./constants.mjs";

const VISUAL_PROFILE_TYPE = "boss-encounter-visual-profile";
const SCHEMA_VERSION = 1;

const DEFAULT_TERRAIN_BY_THEME = Object.freeze({
  ember: "magma-cracks",
  requiem: "void-corrupt",
  prism: "arcane-runes",
  nitrate: "blood-pool"
});

export function getDefaultTerrainForTheme(theme) {
  return DEFAULT_TERRAIN_BY_THEME[theme] ?? "magma-cracks";
}

export function normalizeOptionalUnitNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.min(1, Math.max(0, num));
}

function generateId(prefix = "enc") {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return `${prefix}-${globalThis.crypto.randomUUID().slice(0, 8)}`;
  }
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function deepMerge(target, source) {
  const output = { ...target };
  if (!isPlainObject(source)) return output;
  for (const [key, val] of Object.entries(source)) {
    if (isPlainObject(val) && isPlainObject(output[key])) {
      output[key] = deepMerge(output[key], val);
    } else if (Array.isArray(val)) {
      output[key] = val.map((item) => (isPlainObject(item) ? { ...item } : item));
    } else if (val !== undefined) {
      output[key] = val;
    }
  }
  return output;
}

function clampNumber(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function normalizeString(value, fallback = "") {
  if (typeof value === "string") return value;
  if (value === null || value === undefined) return fallback;
  return String(value);
}

function normalizeStringArray(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((item) => normalizeString(item, "").trim())
    .filter((item) => item.length > 0);
}

function normalizePhase(rawPhase, index) {
  const src = isPlainObject(rawPhase) ? rawPhase : {};
  return {
    id: normalizeString(src.id, "").trim() || generateId(`phase-${index + 1}`),
    name: normalizeString(src.name, `Phase ${index + 1}`),
    subtitle: normalizeString(src.subtitle, ""),
    hpPercent: clampNumber(src.hpPercent, 0, 100, Math.max(10, 75 - index * 25)),
    announcement: normalizeString(src.announcement, ""),
    effectPreset: normalizeString(src.effectPreset, ""),
    terrainPreset: normalizeString(src.terrainPreset, ""),
    webmOverlay: normalizeString(src.webmOverlay, ""),
    audioTrack: normalizeString(src.audioTrack, ""),
    darknessLevel: normalizeOptionalUnitNumber(src.darknessLevel),
    weather: normalizeString(src.weather, "")
  };
}

function normalizePhasesList(rawPhases) {
  if (!Array.isArray(rawPhases)) return [];
  return rawPhases
    .slice(0, MAX_PHASES)
    .map((phase, index) => normalizePhase(phase, index))
    .sort((a, b) => b.hpPercent - a.hpPercent);
}

function normalizeReinforcement(rawGroup, index) {
  const src = isPlainObject(rawGroup) ? rawGroup : {};
  return {
    id: normalizeString(src.id, "").trim() || generateId(`reinf-${index + 1}`),
    name: normalizeString(src.name, `Reinforcement Wave ${index + 1}`),
    tokenIds: normalizeStringArray(src.tokenIds),
    revealed: Boolean(src.revealed)
  };
}

function buildBaseDefaults() {
  return {
    id: generateId("enc"),
    name: "New Boss Encounter",
    sceneId: "",
    bossActorUuid: "",
    bossTokenId: "",
    published: false,
    look: {
      theme: "ember",
      layout: "centred",
      artPath: "",
      backgroundPath: "",
      shaderEffect: "",
      effectIntensity: 1,
      screenShake: "medium",
      startLight: false
    },
    narrative: {
      title: "",
      subtitle: "",
      introQuote: "",
      victoryTitle: "Victory",
      victorySubtitle: "The boss has been vanquished.",
      defeatTitle: "Defeat",
      defeatSubtitle: "Darkness claims the battlefield."
    },
    effects: {
      arrivalPreset: "",
      arrivalWebm: "",
      phaseDefaultPreset: "",
      terrainPreset: "",
      defeatPreset: "",
      defeatWebm: "",
      terrainFollowsBoss: true,
      darknessLevel: null,
      weather: "",
      cameraFocusOnPhase: true
    },
    audio: {
      introTrack: "",
      combatTrack: "",
      phaseTrack: "",
      mythicTrack: "",
      victoryTrack: "",
      enableBuiltInSfx: true,
      arrivalSfx: "",
      phaseSfx: "",
      mythicSfx: "",
      defeatSfx: "",
      volume: 0.8,
      fadeMs: 1000
    },
    triggers: {
      onCombatStart: true,
      onTokenReveal: false,
      onFirstDamage: false,
      sceneRegionId: "",
      autoStartFoundryCombat: true
    },
    timing: {
      introDurationMs: 5000,
      phaseBannerMs: 3500,
      endingDurationMs: 6000,
      autoRevealToken: true,
      placementMode: "if-missing",
      revealDelayMs: 350
    },
    combat: {
      initiativeMode: "stage",
      showInitiativeHandoff: true,
      publicMonsterRolls: false,
      useDiceSoNice: true,
      selectedMonsterTokenIds: [],
      reinforcements: []
    },
    barAndPhases: {
      showBar: true,
      showExactHpToPlayers: false,
      showPercentage: true,
      phases: [],
      mythic: {
        enabled: false,
        triggerAtZero: true,
        name: "Mythic Awakening",
        subtitle: "The true battle begins",
        newMaxHp: 200,
        newTokenImg: "",
        newActorUuid: "",
        refreshLegendaryActions5e: true,
        arrivalPreset: "",
        audioTrack: "",
        darknessLevel: null,
        weather: "",
        phases: []
      }
    },
    legendary: {
      enabled: false,
      syncFrom5e: true,
      actionsMax: 3,
      resistancesMax: 3,
      autoRechargeOnBossTurn: true,
      showOnBossBar: true,
      lairActionEnabled: false,
      lairInitiative: 20,
      lairTitle: "Lair Action",
      lairSubtitle: "The lair surges against the intruders!",
      lairEffectPreset: "",
      lairSfx: ""
    }
  };
}

export function normalizeEncounter(raw = {}) {
  const base = buildBaseDefaults();
  const merged = deepMerge(base, isPlainObject(raw) ? raw : {});

  merged.id = normalizeString(merged.id, "").trim() || base.id;
  merged.name = normalizeString(merged.name, base.name).trim() || base.name;
  merged.sceneId = normalizeString(merged.sceneId, "");
  merged.bossActorUuid = normalizeString(merged.bossActorUuid, "");
  merged.bossTokenId = normalizeString(merged.bossTokenId, "");
  merged.published = Boolean(merged.published);

  merged.look = {
    theme: THEMES.includes(merged.look.theme) ? merged.look.theme : "ember",
    layout: LAYOUTS.includes(merged.look.layout) ? merged.look.layout : "centred",
    artPath: normalizeString(merged.look.artPath, ""),
    backgroundPath: normalizeString(merged.look.backgroundPath, ""),
    shaderEffect: normalizeString(merged.look.shaderEffect, ""),
    effectIntensity: clampNumber(merged.look.effectIntensity, 0, 5, 1),
    screenShake: SHAKE_LEVELS.includes(merged.look.screenShake) ? merged.look.screenShake : "medium",
    startLight: Boolean(merged.look.startLight)
  };

  merged.narrative = {
    title: normalizeString(merged.narrative.title, ""),
    subtitle: normalizeString(merged.narrative.subtitle, ""),
    introQuote: normalizeString(merged.narrative.introQuote, ""),
    victoryTitle: normalizeString(merged.narrative.victoryTitle, base.narrative.victoryTitle),
    victorySubtitle: normalizeString(merged.narrative.victorySubtitle, base.narrative.victorySubtitle),
    defeatTitle: normalizeString(merged.narrative.defeatTitle, base.narrative.defeatTitle),
    defeatSubtitle: normalizeString(merged.narrative.defeatSubtitle, base.narrative.defeatSubtitle)
  };

  const srcEffects = isPlainObject(raw?.effects) ? raw.effects : {};
  merged.effects = {
    arrivalPreset: normalizeString(merged.effects.arrivalPreset, ""),
    arrivalWebm: normalizeString(merged.effects.arrivalWebm, ""),
    phaseDefaultPreset: normalizeString(merged.effects.phaseDefaultPreset, ""),
    terrainPreset: normalizeString(merged.effects.terrainPreset, ""),
    defeatPreset: normalizeString(merged.effects.defeatPreset, ""),
    defeatWebm: normalizeString(merged.effects.defeatWebm, ""),
    terrainFollowsBoss: Boolean(srcEffects.terrainFollowsBoss ?? base.effects.terrainFollowsBoss),
    darknessLevel: normalizeOptionalUnitNumber(srcEffects.darknessLevel ?? base.effects.darknessLevel),
    weather: normalizeString(merged.effects.weather, base.effects.weather),
    cameraFocusOnPhase: Boolean(srcEffects.cameraFocusOnPhase ?? base.effects.cameraFocusOnPhase)
  };

  merged.audio = {
    introTrack: normalizeString(merged.audio.introTrack, ""),
    combatTrack: normalizeString(merged.audio.combatTrack, ""),
    phaseTrack: normalizeString(merged.audio.phaseTrack, ""),
    mythicTrack: normalizeString(merged.audio.mythicTrack, ""),
    victoryTrack: normalizeString(merged.audio.victoryTrack, ""),
    enableBuiltInSfx: merged.audio.enableBuiltInSfx !== undefined ? Boolean(merged.audio.enableBuiltInSfx) : true,
    arrivalSfx: normalizeString(merged.audio.arrivalSfx, ""),
    phaseSfx: normalizeString(merged.audio.phaseSfx, ""),
    mythicSfx: normalizeString(merged.audio.mythicSfx, ""),
    defeatSfx: normalizeString(merged.audio.defeatSfx, ""),
    volume: clampNumber(merged.audio.volume, 0, 1, 0.8),
    fadeMs: Math.round(clampNumber(merged.audio.fadeMs, 0, 30000, 1000))
  };

  const triggersRaw = isPlainObject(merged.triggers) ? merged.triggers : {};
  merged.triggers = {
    onCombatStart: triggersRaw.onCombatStart !== undefined ? Boolean(triggersRaw.onCombatStart) : true,
    onTokenReveal: Boolean(triggersRaw.onTokenReveal),
    onFirstDamage: Boolean(triggersRaw.onFirstDamage),
    sceneRegionId: normalizeString(triggersRaw.sceneRegionId, ""),
    autoStartFoundryCombat:
      triggersRaw.autoStartFoundryCombat !== undefined ? Boolean(triggersRaw.autoStartFoundryCombat) : true
  };

  merged.timing = {
    introDurationMs: Math.round(clampNumber(merged.timing.introDurationMs, 0, 60000, 5000)),
    phaseBannerMs: Math.round(clampNumber(merged.timing.phaseBannerMs, 500, 30000, 3500)),
    endingDurationMs: Math.round(clampNumber(merged.timing.endingDurationMs, 500, 60000, 6000)),
    autoRevealToken: Boolean(merged.timing.autoRevealToken),
    placementMode: PLACEMENT_MODES.includes(merged.timing.placementMode)
      ? merged.timing.placementMode
      : "if-missing",
    revealDelayMs: Math.round(clampNumber(merged.timing.revealDelayMs, 0, 5000, 350))
  };

  merged.combat = {
    initiativeMode: INITIATIVE_MODES.includes(merged.combat.initiativeMode)
      ? merged.combat.initiativeMode
      : "stage",
    showInitiativeHandoff: Boolean(merged.combat.showInitiativeHandoff),
    publicMonsterRolls: Boolean(merged.combat.publicMonsterRolls),
    useDiceSoNice: Boolean(merged.combat.useDiceSoNice),
    selectedMonsterTokenIds: normalizeStringArray(merged.combat.selectedMonsterTokenIds),
    reinforcements: Array.isArray(merged.combat.reinforcements)
      ? merged.combat.reinforcements.map((group, index) => normalizeReinforcement(group, index))
      : []
  };

  const mythicRaw = isPlainObject(merged.barAndPhases?.mythic) ? merged.barAndPhases.mythic : {};
  merged.barAndPhases = {
    showBar: Boolean(merged.barAndPhases.showBar),
    showExactHpToPlayers: Boolean(merged.barAndPhases.showExactHpToPlayers),
    showPercentage: Boolean(merged.barAndPhases.showPercentage),
    phases: normalizePhasesList(merged.barAndPhases.phases),
    mythic: {
      enabled: Boolean(mythicRaw.enabled),
      triggerAtZero: mythicRaw.triggerAtZero !== undefined ? Boolean(mythicRaw.triggerAtZero) : true,
      name: normalizeString(mythicRaw.name, base.barAndPhases.mythic.name),
      subtitle: normalizeString(mythicRaw.subtitle, base.barAndPhases.mythic.subtitle),
      newMaxHp: Math.round(clampNumber(mythicRaw.newMaxHp, 1, 1000000, 200)),
      newTokenImg: normalizeString(mythicRaw.newTokenImg, ""),
      newActorUuid: normalizeString(mythicRaw.newActorUuid, ""),
      refreshLegendaryActions5e: Boolean(mythicRaw.refreshLegendaryActions5e),
      arrivalPreset: normalizeString(mythicRaw.arrivalPreset, ""),
      audioTrack: normalizeString(mythicRaw.audioTrack, ""),
      darknessLevel: normalizeOptionalUnitNumber(mythicRaw.darknessLevel),
      weather: normalizeString(mythicRaw.weather, ""),
      phases: normalizePhasesList(mythicRaw.phases)
    }
  };

  const legRaw = isPlainObject(merged.legendary) ? merged.legendary : {};
  merged.legendary = {
    enabled: Boolean(legRaw.enabled),
    syncFrom5e: legRaw.syncFrom5e !== undefined ? Boolean(legRaw.syncFrom5e) : true,
    actionsMax: Math.round(clampNumber(legRaw.actionsMax, 0, 10, 3)),
    resistancesMax: Math.round(clampNumber(legRaw.resistancesMax, 0, 10, 3)),
    autoRechargeOnBossTurn:
      legRaw.autoRechargeOnBossTurn !== undefined ? Boolean(legRaw.autoRechargeOnBossTurn) : true,
    showOnBossBar: legRaw.showOnBossBar !== undefined ? Boolean(legRaw.showOnBossBar) : true,
    lairActionEnabled: Boolean(legRaw.lairActionEnabled),
    lairInitiative: Math.round(clampNumber(legRaw.lairInitiative, 1, 30, 20)),
    lairTitle: normalizeString(legRaw.lairTitle, base.legendary.lairTitle),
    lairSubtitle: normalizeString(legRaw.lairSubtitle, base.legendary.lairSubtitle),
    lairEffectPreset: normalizeString(legRaw.lairEffectPreset, ""),
    lairSfx: normalizeString(legRaw.lairSfx, "")
  };

  return merged;
}

export function createDefaultEncounter(overrides = {}) {
  const normalized = normalizeEncounter(overrides);
  if (overrides?.effects?.terrainPreset === undefined) {
    normalized.effects.terrainPreset = getDefaultTerrainForTheme(normalized.look.theme);
  }
  return normalized;
}

export function validateEncounter(config) {
  const errors = [];
  const warnings = [];

  if (!isPlainObject(config)) {
    return { valid: false, errors: ["Encounter configuration must be an object."], warnings };
  }

  if (!config.name || typeof config.name !== "string" || !config.name.trim()) {
    errors.push("Encounter name is required.");
  }

  if (config.look) {
    if (config.look.theme && !THEMES.includes(config.look.theme)) {
      errors.push(`Invalid theme "${config.look.theme}". Allowed: ${THEMES.join(", ")}.`);
    }
    if (config.look.layout && !LAYOUTS.includes(config.look.layout)) {
      errors.push(`Invalid layout "${config.look.layout}". Allowed: ${LAYOUTS.join(", ")}.`);
    }
    if (config.look.screenShake && !SHAKE_LEVELS.includes(config.look.screenShake)) {
      errors.push(`Invalid screen shake level "${config.look.screenShake}".`);
    }
  }

  if (config.combat?.initiativeMode && !INITIATIVE_MODES.includes(config.combat.initiativeMode)) {
    errors.push(`Invalid initiative mode "${config.combat.initiativeMode}".`);
  }
  if (config.timing?.placementMode && !PLACEMENT_MODES.includes(config.timing.placementMode)) {
    errors.push(`Invalid placement mode "${config.timing.placementMode}".`);
  }
  if (config.triggers !== undefined && !isPlainObject(config.triggers)) {
    errors.push("Encounter triggers must be an object.");
  }
  if (config.legendary !== undefined && !isPlainObject(config.legendary)) {
    errors.push("Encounter legendary configuration must be an object.");
  }
  if (config.audio?.volume !== undefined) {
    const vol = Number(config.audio.volume);
    if (!Number.isFinite(vol) || vol < 0 || vol > 1) {
      errors.push("Audio volume must be between 0 and 1.");
    }
  }

  const phases = config.barAndPhases?.phases;
  if (Array.isArray(phases)) {
    if (phases.length > MAX_PHASES) {
      errors.push(`Phases cannot exceed ${MAX_PHASES} entries (got ${phases.length}).`);
    }
    const seenPercents = new Set();
    for (const [idx, phase] of phases.entries()) {
      const pct = Number(phase?.hpPercent);
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
        errors.push(`Phase ${idx + 1} has invalid hpPercent (${phase?.hpPercent}). Must be between 0 and 100.`);
      } else if (seenPercents.has(pct)) {
        warnings.push(`Multiple phases share the same HP threshold (${pct}%).`);
      } else {
        seenPercents.add(pct);
      }
    }
  }

  const mythic = config.barAndPhases?.mythic;
  if (mythic?.enabled) {
    const newMaxHp = Number(mythic.newMaxHp);
    if (!Number.isFinite(newMaxHp) || newMaxHp <= 0) {
      errors.push("Mythic newMaxHp must be a positive number when mythic state is enabled.");
    }
    if (Array.isArray(mythic.phases) && mythic.phases.length > MAX_PHASES) {
      errors.push(`Mythic phases cannot exceed ${MAX_PHASES} entries.`);
    }
  }

  if (!config.sceneId) {
    warnings.push("No scene linked to this encounter.");
  }
  if (!config.bossActorUuid && !config.bossTokenId) {
    warnings.push("No boss actor or token linked to this encounter.");
  }
  if (!config.narrative?.title && !config.look?.artPath) {
    warnings.push("Neither narrative title nor boss artwork is set for the intro screen.");
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

export function serializeEncounter(config) {
  const normalized = normalizeEncounter(config);
  return JSON.stringify({
    schemaVersion: SCHEMA_VERSION,
    encounter: normalized
  }, null, 2);
}

export function parseEncounterJson(json) {
  let parsed;
  if (typeof json === "string") {
    try {
      parsed = JSON.parse(json);
    } catch (err) {
      throw new Error(`Invalid encounter JSON: ${err.message}`);
    }
  } else if (isPlainObject(json)) {
    parsed = json;
  } else {
    throw new Error("Encounter JSON payload must be a JSON string or object.");
  }

  if (!isPlainObject(parsed)) {
    throw new Error("Parsed encounter payload is not a valid object.");
  }

  const rawEncounter = isPlainObject(parsed.encounter) ? parsed.encounter : parsed;
  return normalizeEncounter(rawEncounter);
}

export function extractVisualProfile(config) {
  const normalized = normalizeEncounter(config);
  return {
    type: VISUAL_PROFILE_TYPE,
    schemaVersion: SCHEMA_VERSION,
    look: { ...normalized.look },
    effects: { ...normalized.effects },
    barDisplay: {
      showBar: normalized.barAndPhases.showBar,
      showExactHpToPlayers: normalized.barAndPhases.showExactHpToPlayers,
      showPercentage: normalized.barAndPhases.showPercentage
    }
  };
}

export function applyVisualProfile(config, profileInput) {
  let profile = profileInput;
  if (typeof profileInput === "string") {
    try {
      profile = JSON.parse(profileInput);
    } catch (err) {
      throw new Error(`Invalid visual profile JSON: ${err.message}`);
    }
  }
  if (!isPlainObject(profile)) {
    throw new Error("Visual profile must be an object or JSON string.");
  }

  const base = normalizeEncounter(config);
  const patched = {
    ...base,
    look: isPlainObject(profile.look) ? { ...base.look, ...profile.look } : base.look,
    effects: isPlainObject(profile.effects) ? { ...base.effects, ...profile.effects } : base.effects,
    barAndPhases: isPlainObject(profile.barDisplay)
      ? {
          ...base.barAndPhases,
          showBar: profile.barDisplay.showBar ?? base.barAndPhases.showBar,
          showExactHpToPlayers: profile.barDisplay.showExactHpToPlayers ?? base.barAndPhases.showExactHpToPlayers,
          showPercentage: profile.barDisplay.showPercentage ?? base.barAndPhases.showPercentage
        }
      : base.barAndPhases
  };

  return normalizeEncounter(patched);
}
