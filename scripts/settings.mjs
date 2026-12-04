import { MODULE_ID, SETTINGS_KEYS, THEMES } from "./constants.mjs";

export function registerSettings() {
  const settings = globalThis.game?.settings;
  if (!settings || typeof settings.register !== "function") return;

  settings.register(MODULE_ID, SETTINGS_KEYS.ENCOUNTERS, {
    name: "Boss Encounters Store",
    scope: "world",
    config: false,
    type: Object,
    default: {}
  });

  settings.register(MODULE_ID, SETTINGS_KEYS.TEMPLATES, {
    name: "Boss Encounter Templates Store",
    scope: "world",
    config: false,
    type: Object,
    default: {}
  });

  settings.register(MODULE_ID, SETTINGS_KEYS.ACTIVE_STATE, {
    name: "Active Encounter Runtime State",
    scope: "world",
    config: false,
    type: Object,
    default: null
  });

  settings.register(MODULE_ID, SETTINGS_KEYS.CUSTOM_HP_PATH, {
    name: "BOSS_ENCOUNTER.Settings.CustomHpPath.Name",
    hint: "BOSS_ENCOUNTER.Settings.CustomHpPath.Hint",
    scope: "world",
    config: true,
    type: String,
    default: ""
  });

  const themeChoices = THEMES.reduce((acc, theme) => {
    acc[theme] = `BOSS_ENCOUNTER.Themes.${theme}`;
    return acc;
  }, {});

  settings.register(MODULE_ID, SETTINGS_KEYS.DEFAULT_THEME, {
    name: "BOSS_ENCOUNTER.Settings.DefaultTheme.Name",
    hint: "BOSS_ENCOUNTER.Settings.DefaultTheme.Hint",
    scope: "world",
    config: true,
    type: String,
    choices: themeChoices,
    default: "ember"
  });

  settings.register(MODULE_ID, SETTINGS_KEYS.PHOTOSENSITIVE_FALLBACK, {
    name: "BOSS_ENCOUNTER.Settings.Photosensitive.Name",
    hint: "BOSS_ENCOUNTER.Settings.Photosensitive.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: false
  });

  settings.register(MODULE_ID, SETTINGS_KEYS.CLIENT_AUDIO_MULTIPLIER, {
    name: "BOSS_ENCOUNTER.Settings.ClientAudioMultiplier.Name",
    hint: "BOSS_ENCOUNTER.Settings.ClientAudioMultiplier.Hint",
    scope: "client",
    config: true,
    type: Number,
    range: { min: 0, max: 1, step: 0.05 },
    default: 1
  });
}

export function getSetting(key, fallback = undefined) {
  try {
    const settings = globalThis.game?.settings;
    if (!settings || typeof settings.get !== "function") return fallback;
    return settings.get(MODULE_ID, key);
  } catch {
    return fallback;
  }
}

export async function setSetting(key, value) {
  const settings = globalThis.game?.settings;
  if (!settings || typeof settings.set !== "function") return value;
  return settings.set(MODULE_ID, key, value);
}
