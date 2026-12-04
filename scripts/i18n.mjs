/**
 * Safe localization helper that uses Foundry's game.i18n when available
 * and falls back cleanly in Node/headless unit tests.
 */

export function t(key, fallback = "") {
  const i18n = globalThis.game?.i18n;
  if (i18n && typeof i18n.has === "function" && i18n.has(key)) {
    return i18n.localize(key);
  }
  return fallback || key;
}

export function tf(key, data = {}, fallback = "") {
  const i18n = globalThis.game?.i18n;
  if (i18n && typeof i18n.has === "function" && i18n.has(key) && typeof i18n.format === "function") {
    return i18n.format(key, data);
  }
  let text = fallback || key;
  for (const [k, v] of Object.entries(data || {})) {
    text = text.replaceAll(`{${k}}`, String(v ?? ""));
  }
  return text;
}
