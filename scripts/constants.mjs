export const MODULE_ID = "boss-encounter";
export const SOCKET_NAME = "module.boss-encounter";

export const THEMES = Object.freeze(["ember", "requiem", "prism", "nitrate"]);
export const LAYOUTS = Object.freeze(["centred", "art-left", "art-right", "full-bleed"]);
export const SHAKE_LEVELS = Object.freeze(["none", "subtle", "medium", "strong"]);
export const INITIATIVE_MODES = Object.freeze(["stage", "native", "tabletop"]);
export const PLACEMENT_MODES = Object.freeze(["if-missing", "always", "existing"]);

export const MAX_PHASES = 8;

export const ENCOUNTER_STATES = Object.freeze({
  IDLE: "idle",
  INTRO: "intro",
  INITIATIVE: "initiative",
  ACTIVE: "active",
  MYTHIC: "mythic",
  ENDED: "ended"
});

export const SETTINGS_KEYS = Object.freeze({
  ENCOUNTERS: "encounters",
  TEMPLATES: "templates",
  ACTIVE_STATE: "activeEncounterState",
  CUSTOM_HP_PATH: "customHpPath",
  DEFAULT_THEME: "defaultTheme",
  PHOTOSENSITIVE_FALLBACK: "enablePhotosensitiveFallback",
  CLIENT_AUDIO_MULTIPLIER: "clientAudioMultiplier"
});

export const SOCKET_EVENTS = Object.freeze({
  START_INTRO: "START_INTRO",
  SHOW_INITIATIVE: "SHOW_INITIATIVE",
  UPDATE_INITIATIVE: "UPDATE_INITIATIVE",
  BEGIN_COMBAT: "BEGIN_COMBAT",
  SHOW_BOSS_BAR: "SHOW_BOSS_BAR",
  UPDATE_BOSS_BAR: "UPDATE_BOSS_BAR",
  TRIGGER_PHASE: "TRIGGER_PHASE",
  TRIGGER_MYTHIC: "TRIGGER_MYTHIC",
  TRIGGER_LAIR_ACTION: "TRIGGER_LAIR_ACTION",
  PLAY_FX: "PLAY_FX",
  SET_TERRAIN: "SET_TERRAIN",
  MOVE_TERRAIN: "MOVE_TERRAIN",
  CLEAR_TERRAIN: "CLEAR_TERRAIN",
  PLAY_TELEGRAPH: "PLAY_TELEGRAPH",
  CLEAR_TELEGRAPHS: "CLEAR_TELEGRAPHS",
  CAMERA_FOCUS: "CAMERA_FOCUS",
  SCREEN_SHAKE: "SCREEN_SHAKE",
  SHOW_ENDING: "SHOW_ENDING",
  STOP_ENCOUNTER: "STOP_ENCOUNTER",
  STOP_AUDIO: "STOP_AUDIO",
  PLAY_SFX: "PLAY_SFX",
  PLAYER_ROLL_INITIATIVE: "PLAYER_ROLL_INITIATIVE"
});
