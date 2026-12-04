function getByPath(obj, dotPath) {
  if (!obj || typeof dotPath !== "string" || !dotPath.trim()) return undefined;
  const parts = dotPath.split(".");
  let current = obj;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== "object") {
      return undefined;
    }
    current = current[part];
  }
  return current;
}

function setByPath(obj, dotPath, value) {
  if (!obj || typeof obj !== "object" || typeof dotPath !== "string" || !dotPath.trim()) {
    return false;
  }
  const parts = dotPath.split(".");
  let current = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (current[key] === null || current[key] === undefined || typeof current[key] !== "object") {
      current[key] = {};
    }
    current = current[key];
  }
  current[parts[parts.length - 1]] = value;
  return true;
}

function hasPath(obj, dotPath) {
  return getByPath(obj, dotPath) !== undefined;
}

const SYSTEM_HP_PATHS = {
  dnd5e: "system.attributes.hp",
  pf2e: "system.attributes.hp",
  tormenta20: "system.attributes.pv"
};

const GENERIC_HP_CANDIDATES = [
  "system.attributes.hp",
  "system.attributes.pv",
  "system.hp",
  "system.health",
  "system.resources.hp",
  "data.attributes.hp"
];

function resolveHpContainerPath(actor, systemId, customPath) {
  if (customPath && typeof customPath === "string" && customPath.trim()) {
    const clean = customPath.trim();
    if (clean.endsWith(".value")) {
      return {
        containerPath: clean.slice(0, -".value".length),
        valuePath: clean
      };
    }
    const target = getByPath(actor, clean);
    if (typeof target === "number") {
      const parentPath = clean.includes(".") ? clean.slice(0, clean.lastIndexOf(".")) : "";
      return { containerPath: parentPath, valuePath: clean };
    }
    return {
      containerPath: clean,
      valuePath: `${clean}.value`
    };
  }

  const sysPath = SYSTEM_HP_PATHS[systemId];
  if (sysPath && hasPath(actor, sysPath)) {
    return { containerPath: sysPath, valuePath: `${sysPath}.value` };
  }

  for (const candidate of GENERIC_HP_CANDIDATES) {
    if (hasPath(actor, candidate)) {
      return { containerPath: candidate, valuePath: `${candidate}.value` };
    }
  }

  const fallback = sysPath || "system.attributes.hp";
  return { containerPath: fallback, valuePath: `${fallback}.value` };
}

function formatModFormula(mod) {
  const num = Number(mod);
  if (!Number.isFinite(num) || num === 0) return "1d20";
  return num > 0 ? `1d20 + ${num}` : `1d20 - ${Math.abs(num)}`;
}

export function detectSystemId(override) {
  if (override && typeof override === "string") return override;
  return globalThis.game?.system?.id ?? "generic";
}

export function getActorHp(actor, customPath = "", systemOverride) {
  if (!actor || typeof actor !== "object") {
    return { value: 0, max: 0, temp: 0, percent: 0 };
  }

  const systemId = detectSystemId(systemOverride);
  const { containerPath, valuePath } = resolveHpContainerPath(actor, systemId, customPath);
  const container = containerPath ? getByPath(actor, containerPath) : actor;
  const rawVal = getByPath(actor, valuePath);

  const value = Number.isFinite(Number(rawVal))
    ? Number(rawVal)
    : Number.isFinite(Number(container?.value))
      ? Number(container.value)
      : Number.isFinite(Number(container?.current))
        ? Number(container.current)
        : 0;

  const max = Number.isFinite(Number(container?.max))
    ? Number(container.max)
    : Number.isFinite(Number(container?.maximum))
      ? Number(container.maximum)
      : value;

  const temp = Number.isFinite(Number(container?.temp)) ? Number(container.temp) : 0;
  const safeValue = Math.max(0, value);
  const safeMax = Math.max(0, max);
  const percent = safeMax > 0
    ? Math.max(0, Math.min(100, Math.round((safeValue / safeMax) * 10000) / 100))
    : 0;

  return {
    value: safeValue,
    max: safeMax,
    temp: Math.max(0, temp),
    percent
  };
}

export async function setActorHp(actor, newValue, customPath = "", systemOverride) {
  if (!actor || typeof actor !== "object") {
    return { value: 0, max: 0, temp: 0, percent: 0 };
  }

  const systemId = detectSystemId(systemOverride);
  const { valuePath } = resolveHpContainerPath(actor, systemId, customPath);
  const current = getActorHp(actor, customPath, systemOverride);

  const numeric = Number(newValue);
  const safeTarget = Number.isFinite(numeric) ? numeric : current.value;
  const clamped = current.max > 0
    ? Math.max(0, Math.min(current.max, safeTarget))
    : Math.max(0, safeTarget);

  if (typeof actor.update === "function") {
    await actor.update({ [valuePath]: clamped });
  } else {
    setByPath(actor, valuePath, clamped);
  }

  return getActorHp(actor, customPath, systemOverride);
}

export async function adjustActorHp(actor, delta, customPath = "", systemOverride) {
  const current = getActorHp(actor, customPath, systemOverride);
  const numericDelta = Number(delta);
  const target = current.value + (Number.isFinite(numericDelta) ? numericDelta : 0);
  return setActorHp(actor, target, customPath, systemOverride);
}

function toFiniteNum(value) {
  if (value === "" || value === null || value === undefined || typeof value === "boolean") {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

export function getActorInitiativeFormula(actor, systemOverride) {
  if (!actor || typeof actor !== "object") return "1d20";
  const systemId = detectSystemId(systemOverride);

  if (systemId === "dnd5e" || actor.system?.attributes?.init !== undefined) {
    const init = actor.system?.attributes?.init;
    if (typeof init?.formula === "string") {
      const trimmed = init.formula.trim();
      if (trimmed && /^\d*d\d+/i.test(trimmed) && !trimmed.includes("@")) {
        return trimmed;
      }
    }
    const initTotal = toFiniteNum(init?.total);
    if (initTotal !== null) {
      return formatModFormula(initTotal);
    }
    const baseMod = toFiniteNum(init?.mod) ?? toFiniteNum(actor.system?.abilities?.dex?.mod);
    const bonusMod = toFiniteNum(init?.bonus);
    if (baseMod !== null || bonusMod !== null) {
      return formatModFormula((baseMod ?? 0) + (bonusMod ?? 0));
    }
    const valueMod = toFiniteNum(init?.value);
    if (valueMod !== null) {
      return formatModFormula(valueMod);
    }
  }

  if (systemId === "pf2e" || actor.system?.attributes?.initiative !== undefined) {
    const initMod =
      toFiniteNum(actor.system?.attributes?.initiative?.totalModifier) ??
      toFiniteNum(actor.system?.attributes?.initiative?.value) ??
      toFiniteNum(actor.system?.perception?.totalModifier) ??
      toFiniteNum(actor.system?.attributes?.perception?.totalModifier) ??
      toFiniteNum(actor.system?.attributes?.perception?.value);
    if (initMod !== null) {
      return formatModFormula(initMod);
    }
  }

  if (systemId === "tormenta20" || actor.system?.pericias?.inic !== undefined) {
    const inic =
      toFiniteNum(actor.system?.pericias?.inic?.total) ??
      toFiniteNum(actor.system?.pericias?.inic?.value);
    if (inic !== null) {
      return formatModFormula(inic);
    }
  }

  const genericMod =
    toFiniteNum(actor.system?.initiative) ??
    toFiniteNum(actor.system?.attributes?.initiative);
  if (genericMod !== null) {
    return formatModFormula(genericMod);
  }

  return "1d20";
}

export async function refreshLegendaryActions5e(actor, systemOverride) {
  if (!actor || typeof actor !== "object") return false;
  const systemId = detectSystemId(systemOverride);
  const legact = actor.system?.resources?.legact;
  const is5e = systemId === "dnd5e" || legact !== undefined;
  if (!is5e || !legact || typeof legact !== "object") return false;

  const max = Number(legact.max);
  if (!Number.isFinite(max) || max <= 0) return false;

  const usesSpent = "spent" in legact && !("value" in legact);
  if (typeof actor.update === "function") {
    await actor.update(
      usesSpent ? { "system.resources.legact.spent": 0 } : { "system.resources.legact.value": max }
    );
  } else if (usesSpent) {
    legact.spent = 0;
  } else {
    legact.value = max;
  }
  return true;
}

function readSingle5eResource(res) {
  if (!res || typeof res !== "object") return null;
  const max = Number(res.max);
  if (!Number.isFinite(max) || max < 0) return null;
  if (Number.isFinite(Number(res.value))) {
    return {
      value: Math.max(0, Math.min(max, Number(res.value))),
      max,
      mode: "value"
    };
  }
  if (Number.isFinite(Number(res.spent))) {
    const remaining = Math.max(0, Math.min(max, max - Number(res.spent)));
    return {
      value: remaining,
      max,
      mode: "spent"
    };
  }
  return null;
}

export function getLegendaryResources(
  actor,
  { actionsMax = 3, resistancesMax = 3, syncFrom5e = true } = {},
  systemOverride
) {
  const safeActMax = Math.max(0, Math.min(10, Math.round(Number(actionsMax) || 0)));
  const safeResMax = Math.max(0, Math.min(10, Math.round(Number(resistancesMax) || 0)));

  if (syncFrom5e && actor && typeof actor === "object") {
    const legact = readSingle5eResource(actor.system?.resources?.legact);
    const legres = readSingle5eResource(actor.system?.resources?.legres);
    if (legact || legres) {
      return {
        actions: legact
          ? { value: legact.value, max: legact.max }
          : { value: safeActMax, max: safeActMax },
        resistances: legres
          ? { value: legres.value, max: legres.max }
          : { value: safeResMax, max: safeResMax },
        synced: true
      };
    }
  }

  return {
    actions: { value: safeActMax, max: safeActMax },
    resistances: { value: safeResMax, max: safeResMax },
    synced: false
  };
}

export async function setLegendaryResource(
  actor,
  resourceType,
  newValue,
  { syncFrom5e = true } = {},
  systemOverride
) {
  if (!syncFrom5e || !actor || typeof actor !== "object") return false;
  const key = resourceType === "resistances" ? "legres" : "legact";
  const res = actor.system?.resources?.[key];
  const systemId = detectSystemId(systemOverride);
  const is5e = systemId === "dnd5e" || res !== undefined;
  if (!is5e || !res || typeof res !== "object") return false;

  const parsed = readSingle5eResource(res);
  if (!parsed) return false;
  const clamped = Math.max(0, Math.min(parsed.max, Math.round(Number(newValue) || 0)));
  const usesSpent = parsed.mode === "spent";
  const fieldPath = `system.resources.${key}.${usesSpent ? "spent" : "value"}`;
  const targetVal = usesSpent ? Math.max(0, parsed.max - clamped) : clamped;

  if (typeof actor.update === "function") {
    await actor.update({ [fieldPath]: targetVal });
  } else if (usesSpent) {
    res.spent = targetVal;
  } else {
    res.value = targetVal;
  }
  return true;
}

export class SystemAdapter {
  constructor({ customHpPath = "", systemOverride = undefined } = {}) {
    this.customHpPath = customHpPath;
    this.systemOverride = systemOverride;
  }

  detectSystemId() {
    return detectSystemId(this.systemOverride);
  }

  getActorHp(actor, customPath = this.customHpPath) {
    return getActorHp(actor, customPath, this.systemOverride);
  }

  setActorHp(actor, newValue, customPath = this.customHpPath) {
    return setActorHp(actor, newValue, customPath, this.systemOverride);
  }

  adjustActorHp(actor, delta, customPath = this.customHpPath) {
    return adjustActorHp(actor, delta, customPath, this.systemOverride);
  }

  getActorInitiativeFormula(actor) {
    return getActorInitiativeFormula(actor, this.systemOverride);
  }

  refreshLegendaryActions5e(actor) {
    return refreshLegendaryActions5e(actor, this.systemOverride);
  }

  getLegendaryResources(actor, options) {
    return getLegendaryResources(actor, options, this.systemOverride);
  }

  setLegendaryResource(actor, resourceType, newValue, options) {
    return setLegendaryResource(actor, resourceType, newValue, options, this.systemOverride);
  }

  static detectSystemId = detectSystemId;
  static getActorHp = getActorHp;
  static setActorHp = setActorHp;
  static adjustActorHp = adjustActorHp;
  static getActorInitiativeFormula = getActorInitiativeFormula;
  static refreshLegendaryActions5e = refreshLegendaryActions5e;
  static getLegendaryResources = getLegendaryResources;
  static setLegendaryResource = setLegendaryResource;
}
