import test from "node:test";
import assert from "node:assert/strict";
import {
  SystemAdapter,
  detectSystemId,
  getActorHp,
  setActorHp,
  adjustActorHp,
  getActorInitiativeFormula,
  refreshLegendaryActions5e,
  getLegendaryResources,
  setLegendaryResource
} from "../scripts/system-adapter.mjs";

test("getActorHp/setActorHp/adjustActorHp support dnd5e actors", async () => {
  const updates = [];
  const dnd5eActor = {
    system: {
      attributes: {
        hp: { value: 150, max: 200, temp: 10 },
        init: { total: 4 }
      },
      resources: {
        legact: { value: 1, max: 3 }
      }
    },
    async update(patch) {
      updates.push(patch);
      if ("system.attributes.hp.value" in patch) {
        this.system.attributes.hp.value = patch["system.attributes.hp.value"];
      }
      if ("system.resources.legact.value" in patch) {
        this.system.resources.legact.value = patch["system.resources.legact.value"];
      }
    }
  };

  assert.equal(detectSystemId("dnd5e"), "dnd5e");
  assert.deepEqual(getActorHp(dnd5eActor, "", "dnd5e"), {
    value: 150,
    max: 200,
    temp: 10,
    percent: 75
  });
  assert.equal(getActorInitiativeFormula(dnd5eActor, "dnd5e"), "1d20 + 4");

  const afterAdjust = await adjustActorHp(dnd5eActor, -50, "", "dnd5e");
  assert.equal(afterAdjust.value, 100);
  assert.equal(afterAdjust.percent, 50);

  const afterClamp = await setActorHp(dnd5eActor, 999, "", "dnd5e");
  assert.equal(afterClamp.value, 200);
  assert.equal(afterClamp.percent, 100);
  assert.ok(updates.length >= 2);
});

test("getActorHp/setActorHp/adjustActorHp support pf2e actors", async () => {
  const pf2eActor = {
    system: {
      attributes: {
        hp: { value: 90, max: 180, temp: 0 },
        initiative: { totalModifier: 14 }
      }
    }
  };

  assert.deepEqual(getActorHp(pf2eActor, "", "pf2e"), {
    value: 90,
    max: 180,
    temp: 0,
    percent: 50
  });
  assert.equal(getActorInitiativeFormula(pf2eActor, "pf2e"), "1d20 + 14");

  const updated = await adjustActorHp(pf2eActor, -120, "", "pf2e");
  assert.equal(updated.value, 0);
  assert.equal(updated.percent, 0);
});

test("getActorHp/setActorHp/adjustActorHp support tormenta20 actors (system.attributes.pv)", async () => {
  const t20Actor = {
    system: {
      attributes: {
        pv: { value: 120, max: 300, temp: 5 }
      },
      pericias: {
        inic: { total: 8 }
      }
    }
  };

  assert.deepEqual(getActorHp(t20Actor, "", "tormenta20"), {
    value: 120,
    max: 300,
    temp: 5,
    percent: 40
  });
  assert.equal(getActorInitiativeFormula(t20Actor, "tormenta20"), "1d20 + 8");

  const healed = await adjustActorHp(t20Actor, 60, "", "tormenta20");
  assert.equal(healed.value, 180);
  assert.equal(healed.percent, 60);
});

test("getActorHp/setActorHp support generic fallback and custom dot-path", async () => {
  const genericActor = {
    system: {
      health: { value: 45, max: 90 }
    }
  };
  assert.deepEqual(getActorHp(genericActor, "", "custom-rpg"), {
    value: 45,
    max: 90,
    temp: 0,
    percent: 50
  });
  assert.equal(getActorInitiativeFormula(genericActor, "custom-rpg"), "1d20");

  const customActor = {
    system: {
      vitality: { pool: { value: 30, max: 60 } }
    }
  };
  const adapter = new SystemAdapter({ customHpPath: "system.vitality.pool", systemOverride: "homebrew" });
  assert.deepEqual(adapter.getActorHp(customActor), {
    value: 30,
    max: 60,
    temp: 0,
    percent: 50
  });

  const adjusted = await adapter.adjustActorHp(customActor, -15);
  assert.equal(adjusted.value, 15);
  assert.equal(adjusted.percent, 25);

  const directValueActor = {
    system: {
      wounds: { value: 20, max: 40 }
    }
  };
  const updatedDirect = await setActorHp(directValueActor, 10, "system.wounds.value", "homebrew");
  assert.equal(updatedDirect.value, 10);
  assert.equal(updatedDirect.percent, 25);
});

test("refreshLegendaryActions5e refreshes 5e legact and is a safe no-op for non-5e actors", async () => {
  const fiveEActor = {
    system: {
      resources: {
        legact: { value: 0, max: 3 }
      }
    },
    async update(patch) {
      this.system.resources.legact.value = patch["system.resources.legact.value"];
    }
  };

  const refreshed = await refreshLegendaryActions5e(fiveEActor, "dnd5e");
  assert.equal(refreshed, true);
  assert.equal(fiveEActor.system.resources.legact.value, 3);

  const pf2eActor = {
    system: {
      attributes: { hp: { value: 50, max: 50 } }
    }
  };
  const noopPf2e = await refreshLegendaryActions5e(pf2eActor, "pf2e");
  assert.equal(noopPf2e, false);

  const noopNull = await refreshLegendaryActions5e(null, "dnd5e");
  assert.equal(noopNull, false);
});

test("getLegendaryResources & setLegendaryResource support classic 5e, 5e v4 spent/max, and standalone", async () => {
  const classic5e = {
    system: {
      resources: {
        legact: { value: 2, max: 3 },
        legres: { value: 1, max: 3 }
      }
    },
    async update(patch) {
      if ("system.resources.legact.value" in patch) {
        this.system.resources.legact.value = patch["system.resources.legact.value"];
      }
      if ("system.resources.legres.value" in patch) {
        this.system.resources.legres.value = patch["system.resources.legres.value"];
      }
    }
  };

  assert.deepEqual(getLegendaryResources(classic5e, { syncFrom5e: true }, "dnd5e"), {
    actions: { value: 2, max: 3 },
    resistances: { value: 1, max: 3 },
    synced: true
  });

  await setLegendaryResource(classic5e, "actions", 0, { syncFrom5e: true }, "dnd5e");
  assert.equal(classic5e.system.resources.legact.value, 0);
  await setLegendaryResource(classic5e, "resistances", 3, { syncFrom5e: true }, "dnd5e");
  assert.equal(classic5e.system.resources.legres.value, 3);

  const modern5e = {
    system: {
      resources: {
        legact: { spent: 1, max: 3 },
        legres: { spent: 2, max: 3 }
      }
    },
    async update(patch) {
      if ("system.resources.legact.spent" in patch) {
        this.system.resources.legact.spent = patch["system.resources.legact.spent"];
      }
      if ("system.resources.legres.spent" in patch) {
        this.system.resources.legres.spent = patch["system.resources.legres.spent"];
      }
    }
  };

  assert.deepEqual(getLegendaryResources(modern5e, { syncFrom5e: true }, "dnd5e"), {
    actions: { value: 2, max: 3 },
    resistances: { value: 1, max: 3 },
    synced: true
  });

  await setLegendaryResource(modern5e, "actions", 1, { syncFrom5e: true }, "dnd5e");
  assert.equal(modern5e.system.resources.legact.spent, 2);
  await refreshLegendaryActions5e(modern5e, "dnd5e");
  assert.equal(modern5e.system.resources.legact.spent, 0);

  const generic = { system: { attributes: { hp: { value: 100, max: 100 } } } };
  assert.deepEqual(
    getLegendaryResources(generic, { actionsMax: 4, resistancesMax: 2, syncFrom5e: true }, "pf2e"),
    {
      actions: { value: 4, max: 4 },
      resistances: { value: 2, max: 2 },
      synced: false
    }
  );
});

test("getActorInitiativeFormula handles empty string init.bonus on D&D 5e actors cleanly", () => {
  const fiveEActor = {
    system: {
      abilities: { dex: { mod: 4 } },
      attributes: {
        init: {
          bonus: "",
          mod: 4,
          value: 0,
          formula: ""
        }
      }
    }
  };
  assert.equal(getActorInitiativeFormula(fiveEActor, "dnd5e"), "1d20 + 4");

  const fiveEWithBonus = {
    system: {
      abilities: { dex: { mod: 2 } },
      attributes: {
        init: {
          bonus: 3,
          mod: 2
        }
      }
    }
  };
  assert.equal(getActorInitiativeFormula(fiveEWithBonus, "dnd5e"), "1d20 + 5");
});
