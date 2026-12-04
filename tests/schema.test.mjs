import test from "node:test";
import assert from "node:assert/strict";
import {
  createDefaultEncounter,
  normalizeEncounter,
  validateEncounter,
  serializeEncounter,
  parseEncounterJson,
  extractVisualProfile,
  applyVisualProfile
} from "../scripts/schema.mjs";
import { MAX_PHASES } from "../scripts/constants.mjs";

test("createDefaultEncounter returns a complete normalized EncounterConfig", () => {
  const enc = createDefaultEncounter({ name: "Crimson Wyrm" });
  assert.ok(enc.id);
  assert.equal(enc.name, "Crimson Wyrm");
  assert.equal(enc.published, false);
  assert.equal(enc.look.theme, "ember");
  assert.equal(enc.look.layout, "centred");
  assert.equal(enc.look.screenShake, "medium");
  assert.equal(enc.combat.initiativeMode, "stage");
  assert.equal(enc.timing.placementMode, "if-missing");
  assert.equal(enc.timing.revealDelayMs, 350);
  assert.equal(enc.audio.enableBuiltInSfx, true);
  assert.equal(enc.triggers.onCombatStart, true);
  assert.equal(enc.triggers.autoStartFoundryCombat, true);
  assert.equal(enc.triggers.onTokenReveal, false);
  assert.equal(enc.triggers.onFirstDamage, false);
  assert.equal(enc.triggers.sceneRegionId, "");
  assert.equal(enc.barAndPhases.showBar, true);
  assert.equal(enc.barAndPhases.mythic.enabled, false);
  assert.deepEqual(enc.barAndPhases.phases, []);
});

test("normalizeEncounter enforces max 8 phases and sorts descending by hpPercent", () => {
  const manyPhases = Array.from({ length: 12 }, (_, idx) => ({
    id: `p-${idx + 1}`,
    name: `Phase ${idx + 1}`,
    hpPercent: (idx + 1) * 8
  }));

  const normalized = normalizeEncounter({
    name: "Multi-Phase Boss",
    look: { theme: "invalid-theme", layout: "invalid-layout", effectIntensity: 99 },
    timing: { placementMode: "invalid-mode", revealDelayMs: 99999 },
    barAndPhases: {
      phases: manyPhases,
      mythic: {
        enabled: true,
        newMaxHp: -50,
        phases: manyPhases
      }
    }
  });

  assert.equal(normalized.look.theme, "ember");
  assert.equal(normalized.look.layout, "centred");
  assert.equal(normalized.look.effectIntensity, 5);
  assert.equal(normalized.timing.placementMode, "if-missing");
  assert.equal(normalized.timing.revealDelayMs, 5000);

  assert.equal(normalized.barAndPhases.phases.length, MAX_PHASES);
  assert.equal(normalized.barAndPhases.mythic.phases.length, MAX_PHASES);
  assert.equal(normalized.barAndPhases.mythic.newMaxHp, 1);

  for (let i = 1; i < normalized.barAndPhases.phases.length; i++) {
    assert.ok(
      normalized.barAndPhases.phases[i - 1].hpPercent >= normalized.barAndPhases.phases[i].hpPercent,
      "Phases must be sorted descending by hpPercent"
    );
  }
});

test("validateEncounter catches invalid fields and reports warnings for missing scene/boss", () => {
  const invalid = validateEncounter({
    name: "   ",
    look: { theme: "bad", layout: "bad", screenShake: "bad" },
    combat: { initiativeMode: "bad" },
    barAndPhases: {
      phases: Array.from({ length: 9 }, (_, i) => ({ hpPercent: i * 10 })),
      mythic: { enabled: true, newMaxHp: 0 }
    }
  });

  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.length >= 6);

  const validWithWarnings = validateEncounter(createDefaultEncounter({ name: "Test Boss" }));
  assert.equal(validWithWarnings.valid, true);
  assert.equal(validWithWarnings.errors.length, 0);
  assert.ok(validWithWarnings.warnings.length >= 2);
});

test("serializeEncounter and parseEncounterJson round-trip cleanly", () => {
  const original = createDefaultEncounter({
    name: "Malakor",
    sceneId: "scene-1",
    bossActorUuid: "Actor.boss1",
    look: { theme: "requiem", layout: "art-left" },
    barAndPhases: {
      phases: [{ id: "p1", name: "Rite", hpPercent: 50 }]
    }
  });

  const json = serializeEncounter(original);
  const parsed = parseEncounterJson(json);

  assert.equal(parsed.id, original.id);
  assert.equal(parsed.name, "Malakor");
  assert.equal(parsed.look.theme, "requiem");
  assert.equal(parsed.look.layout, "art-left");
  assert.equal(parsed.barAndPhases.phases.length, 1);
  assert.equal(parsed.barAndPhases.phases[0].hpPercent, 50);

  assert.throws(() => parseEncounterJson("{not-json"), /Invalid encounter JSON/);
});

test("extractVisualProfile and applyVisualProfile transfer look, effects, and barDisplay without overwriting narrative/combat", () => {
  const source = createDefaultEncounter({
    name: "Source Boss",
    look: { theme: "prism", layout: "full-bleed", screenShake: "strong", artPath: "img/boss.webp" },
    effects: { arrivalPreset: "astral-descent", terrainPreset: "arcane-runes" },
    barAndPhases: { showBar: true, showExactHpToPlayers: true, showPercentage: false }
  });

  const target = createDefaultEncounter({
    name: "Target Boss",
    narrative: { title: "Keep This Title" },
    combat: { initiativeMode: "native" }
  });

  const profile = extractVisualProfile(source);
  assert.equal(profile.type, "boss-encounter-visual-profile");

  const updated = applyVisualProfile(target, JSON.stringify(profile));
  assert.equal(updated.name, "Target Boss");
  assert.equal(updated.narrative.title, "Keep This Title");
  assert.equal(updated.combat.initiativeMode, "native");
  assert.equal(updated.look.theme, "prism");
  assert.equal(updated.look.layout, "full-bleed");
  assert.equal(updated.effects.arrivalPreset, "astral-descent");
  assert.equal(updated.barAndPhases.showExactHpToPlayers, true);
  assert.equal(updated.barAndPhases.showPercentage, false);
});
