import test from "node:test";
import assert from "node:assert/strict";
import { EncounterManager } from "../scripts/encounter-manager.mjs";
import { createDefaultEncounter, getDefaultTerrainForTheme } from "../scripts/schema.mjs";
import { SystemAdapter } from "../scripts/system-adapter.mjs";
import { ENCOUNTER_STATES, SOCKET_EVENTS } from "../scripts/constants.mjs";

function createTestHarness() {
  const calls = {
    socket: [],
    audio: [],
    fx: [],
    overlays: [],
    activeStates: []
  };

  const socket = {
    emitAsGM(event, payload) {
      calls.socket.push({ event, payload });
    },
    emit() {},
    emitToGM() {},
    register() {
      return () => {};
    }
  };

  const audio = {
    setVolume() {},
    async playTrack(src, opts) {
      calls.audio.push({ op: "playTrack", src, opts });
    },
    async playCue(src, opts) {
      calls.audio.push({ op: "playCue", src, opts });
    },
    async playSfx(cueName, opts) {
      calls.audio.push({ op: "playSfx", cueName, opts });
      return true;
    },
    async stopAll(opts) {
      calls.audio.push({ op: "stopAll", opts });
    }
  };

  const fx = {
    async playEffect(opts) {
      calls.fx.push({ op: "playEffect", ...opts });
    },
    async setTerrain(opts) {
      calls.fx.push({ op: "setTerrain", ...opts });
    },
    async clearTerrain() {
      calls.fx.push({ op: "clearTerrain" });
    },
    triggerScreenShake(level) {
      calls.fx.push({ op: "triggerScreenShake", level });
    },
    async clearAll() {
      calls.fx.push({ op: "clearAll" });
    }
  };

  const overlays = {
    async showIntro(enc, opts) {
      calls.overlays.push({ op: "showIntro", enc, opts });
    },
    async showInitiativeStage(state, opts) {
      calls.overlays.push({ op: "showInitiativeStage", state, opts });
    },
    updateInitiativeStage(state) {
      calls.overlays.push({ op: "updateInitiativeStage", state });
    },
    hideInitiativeStage() {
      calls.overlays.push({ op: "hideInitiativeStage" });
    },
    async showBossBar(state) {
      calls.overlays.push({ op: "showBossBar", state });
    },
    updateBossBar(state) {
      calls.overlays.push({ op: "updateBossBar", state });
    },
    async announcePhase(phase) {
      calls.overlays.push({ op: "announcePhase", phase });
    },
    hideBossBar() {
      calls.overlays.push({ op: "hideBossBar" });
    },
    async showGmPanel(state, callbacks) {
      calls.overlays.push({ op: "showGmPanel", state, callbacks });
    },
    updateGmPanel(state) {
      calls.overlays.push({ op: "updateGmPanel", state });
    },
    hideGmPanel() {
      calls.overlays.push({ op: "hideGmPanel" });
    },
    async showEnding(payload) {
      calls.overlays.push({ op: "showEnding", payload });
    },
    hideAll() {
      calls.overlays.push({ op: "hideAll" });
    }
  };

  let encounters = {};
  let templates = {};
  const store = {
    getEncounters: () => ({ ...encounters }),
    setEncounters: async (next) => {
      encounters = { ...next };
    },
    getTemplates: () => ({ ...templates }),
    setTemplates: async (next) => {
      templates = { ...next };
    },
    getActiveState: () => calls.activeStates.at(-1) ?? null,
    setActiveState: async (state) => {
      calls.activeStates.push(state);
    }
  };

  const manager = new EncounterManager({
    socket,
    audio,
    fx,
    overlays,
    adapter: new SystemAdapter({ systemOverride: "dnd5e" }),
    store
  });

  return { manager, calls };
}

function makeBossActor(hp = 100, max = 100, legactValue = 0, legactMax = 3) {
  return {
    id: "boss-actor-1",
    uuid: "Actor.boss-actor-1",
    name: "Ignis Rex",
    system: {
      attributes: {
        hp: { value: hp, max, temp: 0 },
        init: { total: 5 }
      },
      resources: {
        legact: { value: legactValue, max: legactMax }
      }
    },
    async update(patch) {
      if ("system.attributes.hp.value" in patch) {
        this.system.attributes.hp.value = patch["system.attributes.hp.value"];
      }
      if ("system.attributes.hp.max" in patch) {
        this.system.attributes.hp.max = patch["system.attributes.hp.max"];
      }
      if ("system.resources.legact.value" in patch) {
        this.system.resources.legact.value = patch["system.resources.legact.value"];
      }
    }
  };
}

test("phases trigger in descending hpPercent order with single-trigger guard per phase", async () => {
  const { manager, calls } = createTestHarness();
  const actor = makeBossActor(100, 100);
  const encounter = createDefaultEncounter({
    name: "Phase Order Boss",
    bossActorUuid: actor.uuid,
    timing: { introDurationMs: 0 },
    combat: { showInitiativeHandoff: false },
    barAndPhases: {
      phases: [
        { id: "p-low", name: "Low Phase", hpPercent: 25, effectPreset: "dragon-roar" },
        { id: "p-high", name: "High Phase", hpPercent: 75, effectPreset: "magma-burst" },
        { id: "p-mid", name: "Mid Phase", hpPercent: 50, effectPreset: "blood-frenzy" }
      ]
    }
  });

  await manager.startEncounter(encounter, { actor });
  assert.equal(manager.getState().status, ENCOUNTER_STATES.ACTIVE);

  // Drop straight from 100% to 40% -> should trigger 75% then 50% in descending order
  await manager.processHpUpdate({ value: 40, max: 100, percent: 40 }, { actor });
  let announced = calls.overlays
    .filter((c) => c.op === "announcePhase")
    .map((c) => c.phase.id);
  assert.deepEqual(announced, ["p-high", "p-mid"]);

  // Healing back up and dropping again must NOT re-trigger already triggered phases
  await manager.processHpUpdate({ value: 80, max: 100, percent: 80 }, { actor });
  await manager.processHpUpdate({ value: 45, max: 100, percent: 45 }, { actor });
  announced = calls.overlays
    .filter((c) => c.op === "announcePhase")
    .map((c) => c.phase.id);
  assert.deepEqual(announced, ["p-high", "p-mid"]);

  // Dropping to 20% triggers only p-low
  await manager.processHpUpdate({ value: 20, max: 100, percent: 20 }, { actor });
  announced = calls.overlays
    .filter((c) => c.op === "announcePhase")
    .map((c) => c.phase.id);
  assert.deepEqual(announced, ["p-high", "p-mid", "p-low"]);
});

test("0 HP triggers mythic transition (new HP pool + 5e legendary refresh) then defeat on second 0 HP", async () => {
  const { manager, calls } = createTestHarness();
  const actor = makeBossActor(100, 100, 0, 3);
  const encounter = createDefaultEncounter({
    name: "Mythic Wyrm",
    bossActorUuid: actor.uuid,
    timing: { introDurationMs: 0 },
    combat: { showInitiativeHandoff: false },
    narrative: { victoryTitle: "Wyrm Slain", victorySubtitle: "Peace returns" },
    effects: { defeatPreset: "ash-dissolve" },
    barAndPhases: {
      phases: [{ id: "base-50", name: "Base Half", hpPercent: 50 }],
      mythic: {
        enabled: true,
        triggerAtZero: true,
        name: "Solar Rebirth",
        subtitle: "Mythic Form",
        newMaxHp: 250,
        refreshLegendaryActions5e: true,
        arrivalPreset: "mythic-awakening",
        phases: [{ id: "mythic-50", name: "Supernova", hpPercent: 50 }]
      }
    }
  });

  await manager.startEncounter(encounter, { actor });

  // First 0 HP -> Mythic transition
  await manager.processHpUpdate({ value: 0, max: 100, percent: 0 }, { actor });
  const mythicState = manager.getState();
  assert.equal(mythicState.status, ENCOUNTER_STATES.MYTHIC);
  assert.equal(mythicState.isMythic, true);
  assert.equal(mythicState.hp.value, 250);
  assert.equal(mythicState.hp.max, 250);
  assert.equal(actor.system.attributes.hp.value, 250);
  assert.equal(actor.system.attributes.hp.max, 250);
  assert.equal(actor.system.resources.legact.value, 3);

  // Mythic phase threshold triggers at 50% of mythic HP
  await manager.processHpUpdate({ value: 125, max: 250, percent: 50 }, { actor });
  const mythicAnnounced = calls.overlays
    .filter((c) => c.op === "announcePhase")
    .map((c) => c.phase.id);
  assert.deepEqual(mythicAnnounced, ["mythic-50"]);

  // Second 0 HP while already mythic -> defeat outcome, victory banner & victory audio
  await manager.processHpUpdate({ value: 0, max: 250, percent: 0 }, { actor });
  const endedState = manager.getState();
  assert.equal(endedState.status, ENCOUNTER_STATES.ENDED);
  assert.equal(endedState.outcome, "defeat");
  const endingCall = calls.overlays.findLast((c) => c.op === "showEnding");
  assert.equal(endingCall.payload.outcome, "victory");
  assert.equal(endingCall.payload.title, "Wyrm Slain");
});

test("0 HP triggers defeat immediately when mythic is disabled", async () => {
  const { manager, calls } = createTestHarness();
  const actor = makeBossActor(80, 80);
  const encounter = createDefaultEncounter({
    name: "Mortal Boss",
    bossActorUuid: actor.uuid,
    timing: { introDurationMs: 0 },
    combat: { showInitiativeHandoff: false },
    narrative: { victoryTitle: "Boss Vanquished" },
    effects: { defeatPreset: "soul-shatter" },
    barAndPhases: {
      mythic: { enabled: false }
    }
  });

  await manager.startEncounter(encounter, { actor });
  await manager.processHpUpdate({ value: 0, max: 80, percent: 0 }, { actor });

  const state = manager.getState();
  assert.equal(state.status, ENCOUNTER_STATES.ENDED);
  assert.equal(state.isMythic, false);
  assert.equal(state.outcome, "defeat");
  assert.ok(calls.fx.some((c) => c.op === "playEffect" && c.presetId === "soul-shatter"));
});

test("summonReinforcement unhides scene tokens and adds missing combatants to combat", async () => {
  const { manager, calls } = createTestHarness();
  const tokenDocs = new Map([
    [
      "tok-1",
      {
        id: "tok-1",
        actorId: "act-1",
        hidden: true,
        x: 100,
        y: 200,
        async update(patch) {
          Object.assign(this, patch);
        }
      }
    ],
    [
      "tok-2",
      {
        id: "tok-2",
        actorId: "act-2",
        hidden: true,
        x: 300,
        y: 400,
        async update(patch) {
          Object.assign(this, patch);
        }
      }
    ]
  ]);

  const createdCombatants = [];
  const mockScene = {
    id: "scene-1",
    tokens: { get: (id) => tokenDocs.get(id) ?? null }
  };
  const mockCombat = {
    combatants: [{ tokenId: "tok-1" }],
    async createEmbeddedDocuments(type, docs) {
      createdCombatants.push({ type, docs });
      return docs;
    }
  };

  const encounter = createDefaultEncounter({
    name: "Reinforcement Boss",
    timing: { introDurationMs: 0 },
    combat: {
      showInitiativeHandoff: false,
      reinforcements: [{ id: "wave-1", name: "Cultists", tokenIds: ["tok-1", "tok-2"], revealed: false }]
    },
    effects: { arrivalPreset: "shadow-step" }
  });

  await manager.startEncounter(encounter);
  const fxBeforeSummon = calls.fx.filter((c) => c.op === "playEffect" && c.presetId === "shadow-step").length;
  assert.equal(fxBeforeSummon, 1);

  const group = await manager.summonReinforcement("wave-1", {
    scene: mockScene,
    combat: mockCombat
  });

  assert.equal(group.revealed, true);
  assert.equal(tokenDocs.get("tok-1").hidden, false);
  assert.equal(tokenDocs.get("tok-2").hidden, false);
  assert.equal(createdCombatants.length, 1);
  assert.equal(createdCombatants[0].type, "Combatant");
  assert.deepEqual(createdCombatants[0].docs, [
    { tokenId: "tok-2", sceneId: "scene-1", actorId: "act-2" }
  ]);
  assert.equal(
    calls.fx.filter((c) => c.op === "playEffect" && c.presetId === "shadow-step").length,
    3
  );
});

test("previewOnly mode isolates sockets, actor/token writes, and persisted active state", async () => {
  const { manager, calls } = createTestHarness();
  const actor = makeBossActor(100, 100, 1, 3);
  let tokenUpdated = false;
  const token = {
    id: "boss-tok",
    center: { x: 500, y: 500 },
    document: {
      hidden: true,
      async update() {
        tokenUpdated = true;
      }
    }
  };

  const encounter = createDefaultEncounter({
    name: "Preview Boss",
    bossActorUuid: actor.uuid,
    bossTokenId: token.id,
    timing: { introDurationMs: 2500, autoRevealToken: true },
    narrative: { title: "Preview Title" },
    combat: { showInitiativeHandoff: false },
    barAndPhases: {
      mythic: { enabled: true, newMaxHp: 200, newTokenImg: "img/mythic.png" }
    }
  });

  await manager.startEncounter(encounter, { previewOnly: true, actor, token });
  assert.equal(manager.getState().previewOnly, true);
  assert.equal(tokenUpdated, false);
  assert.equal(calls.socket.length, 0);
  assert.equal(calls.activeStates.length, 0);

  await manager.advanceFromIntro();
  await manager.adjustBossHp(-40, { actor });
  assert.equal(actor.system.attributes.hp.value, 100, "Actor HP must remain untouched in previewOnly");
  assert.equal(manager.getState().hp.value, 60);

  await manager.triggerMythic({ actor, token });
  assert.equal(actor.system.attributes.hp.max, 100, "Actor max HP must remain untouched in previewOnly");
  assert.equal(tokenUpdated, false);
  assert.equal(calls.socket.length, 0);
  assert.equal(calls.activeStates.length, 0);

  await manager.stopEncounter();
  assert.equal(calls.socket.length, 0);
  assert.equal(calls.activeStates.length, 0);
});

test("registerBossFromTarget & findEncounterForBoss register NPC bosses only and reuse existing", async () => {
  const { manager } = createTestHarness();
  const pcActor = { id: "pc-1", uuid: "Actor.pc-1", name: "Hero", hasPlayerOwner: true };
  await assert.rejects(() => manager.registerBossFromTarget({ actor: pcActor }));

  const bossActor = makeBossActor(180, 180);
  const bossToken = {
    id: "tok-boss-1",
    name: "Ignis Rex",
    scene: { id: "scene-volcano" },
    actor: bossActor,
    document: { texture: { src: "tokens/ignis.png" } }
  };

  const first = await manager.registerBossFromTarget({ actor: bossActor, token: bossToken });
  assert.equal(first.created, true);
  assert.equal(first.encounter.bossTokenId, "tok-boss-1");
  assert.equal(first.encounter.bossActorUuid, "Actor.boss-actor-1");
  assert.equal(first.encounter.sceneId, "scene-volcano");

  const found = manager.findEncounterForBoss({ tokenId: "tok-boss-1" });
  assert.equal(found?.id, first.encounter.id);

  const second = await manager.registerBossFromTarget({ actor: bossActor, token: bossToken });
  assert.equal(second.created, false);
  assert.equal(second.encounter.id, first.encounter.id);
});

test("handleActorUpdate strictly tracks only the registered Boss token (ignores duplicate unlinked monsters)", async () => {
  const { manager } = createTestHarness();
  const bossActor = {
    ...makeBossActor(120, 120),
    uuid: "Scene.s1.Token.tok-boss.Actor.base-dragon",
    id: "base-dragon",
    token: { id: "tok-boss" }
  };
  const minionSameSpecies = {
    ...makeBossActor(50, 120),
    uuid: "Scene.s1.Token.tok-clone.Actor.base-dragon",
    id: "base-dragon",
    token: { id: "tok-clone" }
  };

  const encounter = createDefaultEncounter({
    name: "Unique Dragon Boss",
    bossTokenId: "tok-boss",
    bossActorUuid: bossActor.uuid,
    timing: { introDurationMs: 0 },
    combat: { showInitiativeHandoff: false }
  });

  await manager.startEncounter(encounter, { actor: bossActor });
  assert.equal(manager.getState().hp.value, 120);

  // Updating a different token of the same base actor must be ignored
  const ignored = await manager.handleActorUpdate(minionSameSpecies);
  assert.equal(ignored, null);
  assert.equal(manager.getState().hp.value, 120);

  // Updating the registered boss token updates HP
  bossActor.system.attributes.hp.value = 75;
  await manager.handleActorUpdate(bossActor);
  assert.equal(manager.getState().hp.value, 75);
});

test("_ensureFoundryCombat creates combat with boss + player tokens (and skips in previewOnly)", async () => {
  const { manager } = createTestHarness();
  const createdCombats = [];
  const addedCombatants = [];

  const prevCombatClass = globalThis.Combat;
  const prevGame = globalThis.game;
  const prevCanvas = globalThis.canvas;

  try {
    const mockCombat = {
      combatants: [],
      async activate() {
        globalThis.game.combat = this;
        return this;
      },
      async createEmbeddedDocuments(type, docs) {
        addedCombatants.push({ type, docs });
        for (const d of docs) this.combatants.push(d);
        return docs;
      }
    };
    globalThis.Combat = {
      async create(data) {
        createdCombats.push(data);
        return mockCombat;
      }
    };
    globalThis.game = { combat: null, user: { isGM: true } };
    globalThis.canvas = {
      scene: { id: "scene-arena" },
      tokens: {
        get: (id) => (id === "tok-boss" ? bossToken : null),
        placeables: []
      }
    };

    const bossActor = makeBossActor(150, 150);
    const bossToken = {
      id: "tok-boss",
      scene: { id: "scene-arena" },
      actor: bossActor,
      document: { actorId: bossActor.id, hidden: false, texture: { src: "boss.png" } }
    };
    const playerToken = {
      id: "tok-pc-1",
      scene: { id: "scene-arena" },
      actor: { id: "pc-1", hasPlayerOwner: true },
      document: { actorId: "pc-1", hidden: false }
    };
    const randomMonster = {
      id: "tok-goblin",
      scene: { id: "scene-arena" },
      actor: { id: "gob-1", hasPlayerOwner: false },
      document: { actorId: "gob-1", hidden: false }
    };
    globalThis.canvas.tokens.placeables = [bossToken, playerToken, randomMonster];

    const encounter = createDefaultEncounter({
      name: "Arena Boss",
      sceneId: "scene-arena",
      bossTokenId: "tok-boss",
      bossActorUuid: bossActor.uuid,
      timing: { introDurationMs: 0 },
      combat: { showInitiativeHandoff: false }
    });

    // previewOnly must NOT create a Foundry Combat
    await manager.startEncounter(encounter, { previewOnly: true, actor: bossActor, token: bossToken });
    assert.equal(createdCombats.length, 0);

    // Live battle MUST create a Foundry Combat with only boss + player tokens (NOT randomMonster)
    await manager.startEncounter(encounter, { previewOnly: false, actor: bossActor, token: bossToken });
    assert.equal(createdCombats.length, 1);
    assert.deepEqual(createdCombats[0], { scene: "scene-arena" });
    assert.equal(addedCombatants.length, 1);
    assert.deepEqual(
      addedCombatants[0].docs.map((d) => d.tokenId),
      ["tok-boss", "tok-pc-1"]
    );
  } finally {
    globalThis.Combat = prevCombatClass;
    globalThis.game = prevGame;
    globalThis.canvas = prevCanvas;
  }
});

test("missing boss token triggers promptTokenPlacement, spawns hidden during intro, reveals & pans on advanceFromIntro, and joins Combat", async () => {
  const { manager, calls } = createTestHarness();
  const prevCombatClass = globalThis.Combat;
  const prevGame = globalThis.game;
  const prevCanvas = globalThis.canvas;

  try {
    const spawnedDocs = [];
    const createdCombats = [];
    const addedCombatants = [];
    const panCalls = [];
    let promptCalls = 0;

    const bossActor = {
      ...makeBossActor(220, 220),
      prototypeToken: { width: 2, height: 2, texture: { src: "tokens/dragon.png" } },
      async getTokenDocument(overrides) {
        return {
          name: "Ignis Rex",
          actorId: "boss-actor-1",
          width: 2,
          height: 2,
          texture: { src: "tokens/dragon.png" },
          ...overrides
        };
      }
    };

    const tokensById = new Map();
    const mockCombat = {
      combatants: [],
      async activate() {
        globalThis.game.combat = this;
        return this;
      },
      async createEmbeddedDocuments(type, docs) {
        addedCombatants.push({ type, docs });
        for (const d of docs) this.combatants.push(d);
        return docs;
      }
    };

    globalThis.Combat = {
      async create(data) {
        createdCombats.push(data);
        return mockCombat;
      }
    };
    globalThis.game = { combat: null, user: { isGM: true } };
    globalThis.canvas = {
      scene: {
        id: "scene-lair",
        async createEmbeddedDocuments(type, docs) {
          assert.equal(type, "Token");
          const created = docs.map((d, idx) => {
            const doc = {
              id: `spawned-tok-${idx + 1}`,
              actorId: d.actorId,
              x: d.x,
              y: d.y,
              rotation: d.rotation,
              hidden: d.hidden,
              async update(patch) {
                Object.assign(this, patch);
              }
            };
            const placeable = {
              id: doc.id,
              x: doc.x,
              y: doc.y,
              w: 200,
              h: 200,
              center: { x: doc.x + 100, y: doc.y + 100 },
              actor: bossActor,
              document: doc,
              scene: globalThis.canvas.scene
            };
            tokensById.set(doc.id, placeable);
            spawnedDocs.push(doc);
            return doc;
          });
          return created;
        }
      },
      tokens: {
        get: (id) => tokensById.get(id) ?? null,
        placeables: []
      },
      async animatePan(opts) {
        panCalls.push(opts);
      }
    };

    manager.fx.promptTokenPlacement = async (opts) => {
      promptCalls += 1;
      assert.equal(opts.widthUnits, 2);
      assert.equal(opts.heightUnits, 2);
      return {
        cancelled: false,
        x: 500,
        y: 300,
        centerX: 600,
        centerY: 400,
        rotation: 45
      };
    };

    const saved = await manager.saveEncounter(
      createDefaultEncounter({
        name: "Dragon Spawn Boss",
        bossActorUuid: bossActor.uuid,
        narrative: { title: "Ignis Rex" },
        effects: { arrivalPreset: "hellbreach" },
        timing: {
          introDurationMs: 4000,
          autoRevealToken: true,
          placementMode: "if-missing",
          revealDelayMs: 0
        },
        combat: { showInitiativeHandoff: false }
      })
    );

    const stateAfterStart = await manager.startEncounter(saved.id, { actor: bossActor });
    assert.equal(promptCalls, 1);
    assert.equal(stateAfterStart.status, ENCOUNTER_STATES.INTRO);
    assert.equal(spawnedDocs.length, 1);
    assert.equal(spawnedDocs[0].x, 500);
    assert.equal(spawnedDocs[0].y, 300);
    assert.equal(spawnedDocs[0].rotation, 45);
    assert.equal(spawnedDocs[0].hidden, true, "Token must stay hidden during Intro overlay");
    assert.equal(manager.getEncounter(saved.id).bossTokenId, "spawned-tok-1");
    assert.equal(
      calls.fx.filter((c) => c.op === "playEffect" && c.presetId === "hellbreach").length,
      0,
      "Arrival shader must NOT fire prematurely during Intro"
    );
    assert.deepEqual(
      addedCombatants[0].docs.map((d) => d.tokenId),
      ["spawned-tok-1"]
    );

    // Advance from Intro -> pans camera, plays arrival shader at (centerX, centerY), and reveals token
    await manager.advanceFromIntro();
    assert.equal(panCalls.length, 1);
    assert.equal(panCalls[0].x, 600);
    assert.equal(panCalls[0].y, 400);
    assert.equal(spawnedDocs[0].hidden, false, "Token must reveal after Intro finishes");
    const arrivalFx = calls.fx.find((c) => c.op === "playEffect" && c.presetId === "hellbreach");
    assert.ok(arrivalFx);
    assert.equal(arrivalFx.x, 600);
    assert.equal(arrivalFx.y, 400);
  } finally {
    globalThis.Combat = prevCombatClass;
    globalThis.game = prevGame;
    globalThis.canvas = prevCanvas;
  }
});

test("cancelling token placement aborts startEncounter with zero tokens, overlays, audio, or combat created", async () => {
  const { manager, calls } = createTestHarness();
  const prevCombatClass = globalThis.Combat;
  const prevGame = globalThis.game;
  const prevCanvas = globalThis.canvas;

  try {
    let tokenCreated = false;
    let combatCreated = false;

    globalThis.Combat = {
      async create() {
        combatCreated = true;
        return null;
      }
    };
    globalThis.game = { combat: null, user: { isGM: true } };
    globalThis.canvas = {
      scene: {
        id: "scene-1",
        async createEmbeddedDocuments() {
          tokenCreated = true;
          return [];
        }
      },
      tokens: { get: () => null, placeables: [] }
    };

    manager.fx.promptTokenPlacement = async () => ({ cancelled: true });

    const bossActor = makeBossActor(150, 150);
    const encounter = createDefaultEncounter({
      name: "Cancelled Boss",
      bossActorUuid: bossActor.uuid,
      timing: { placementMode: "always" },
      audio: { introTrack: "audio/intro.ogg" },
      narrative: { title: "Cancelled" }
    });

    const result = await manager.startEncounter(encounter, { actor: bossActor });
    assert.equal(result.cancelled, true);
    assert.equal(manager.getState().status, ENCOUNTER_STATES.IDLE);
    assert.equal(tokenCreated, false);
    assert.equal(combatCreated, false);
    assert.equal(calls.overlays.length, 0);
    assert.equal(calls.audio.length, 0);
    assert.equal(calls.socket.length, 0);
  } finally {
    globalThis.Combat = prevCombatClass;
    globalThis.game = prevGame;
    globalThis.canvas = prevCanvas;
  }
});

test("forcePlacement: true moves existing boss token via document.update instead of spawning a duplicate", async () => {
  const { manager } = createTestHarness();
  const prevCanvas = globalThis.canvas;

  try {
    let createCalls = 0;
    const tokenUpdates = [];
    const bossActor = makeBossActor(180, 180);
    const existingToken = {
      id: "existing-boss-tok",
      x: 100,
      y: 100,
      w: 100,
      h: 100,
      center: { x: 150, y: 150 },
      actor: bossActor,
      document: {
        id: "existing-boss-tok",
        hidden: false,
        async update(patch) {
          tokenUpdates.push(patch);
          Object.assign(this, patch);
        }
      }
    };

    globalThis.canvas = {
      scene: {
        id: "scene-1",
        async createEmbeddedDocuments() {
          createCalls += 1;
          return [];
        }
      },
      tokens: {
        get: (id) => (id === "existing-boss-tok" ? existingToken : null),
        placeables: [existingToken]
      }
    };

    manager.fx.promptTokenPlacement = async () => ({
      cancelled: false,
      x: 700,
      y: 400,
      centerX: 750,
      centerY: 450,
      rotation: 90
    });

    const encounter = createDefaultEncounter({
      name: "Relocated Boss",
      bossTokenId: "existing-boss-tok",
      bossActorUuid: bossActor.uuid,
      timing: { introDurationMs: 0, autoRevealToken: true, revealDelayMs: 0 },
      combat: { showInitiativeHandoff: false }
    });

    await manager.startEncounter(encounter, {
      actor: bossActor,
      token: existingToken,
      forcePlacement: true
    });

    assert.equal(createCalls, 0, "Must not spawn duplicate token when token already exists");
    assert.ok(tokenUpdates.length >= 2);
    assert.deepEqual(tokenUpdates[0], {
      x: 700,
      y: 400,
      rotation: 90,
      hidden: true
    });
    assert.deepEqual(tokenUpdates.at(-1), { hidden: false });
  } finally {
    globalThis.canvas = prevCanvas;
  }
});

test("beginCombat calls combat.startCombat() when triggers.autoStartFoundryCombat is true and skips in previewOnly", async () => {
  const { manager } = createTestHarness();
  const prevCombatClass = globalThis.Combat;
  const prevGame = globalThis.game;
  const prevCanvas = globalThis.canvas;

  try {
    let startCombatCalls = 0;
    const mockCombat = {
      started: false,
      combatants: [],
      async activate() {
        globalThis.game.combat = this;
        return this;
      },
      async createEmbeddedDocuments(type, docs) {
        for (const d of docs) this.combatants.push(d);
        return docs;
      },
      async startCombat() {
        startCombatCalls += 1;
        this.started = true;
      }
    };
    globalThis.Combat = {
      async create() {
        return mockCombat;
      }
    };
    globalThis.game = { combat: null, user: { isGM: true } };
    globalThis.canvas = {
      scene: { id: "scene-1" },
      tokens: { get: () => null, placeables: [] }
    };

    const encounter = createDefaultEncounter({
      name: "Combat Auto-Start Boss",
      timing: { introDurationMs: 0, placementMode: "existing" },
      combat: { showInitiativeHandoff: false },
      triggers: { autoStartFoundryCombat: true }
    });

    await manager.startEncounter(encounter, { previewOnly: true });
    assert.equal(startCombatCalls, 0, "previewOnly must never call combat.startCombat()");

    await manager.startEncounter(encounter, { previewOnly: false });
    assert.equal(startCombatCalls, 1, "live encounter must call combat.startCombat()");
  } finally {
    globalThis.Combat = prevCombatClass;
    globalThis.game = prevGame;
    globalThis.canvas = prevCanvas;
  }
});

test("handleCombatStart auto-launches only a registered Boss with triggers.onCombatStart and skips initiative stage", async () => {
  const { manager, calls } = createTestHarness();
  const prevCanvas = globalThis.canvas;
  try {
    const bossActor = makeBossActor(200, 200);
    const bossToken = {
      id: "tok-registered-boss",
      actor: bossActor,
      document: { id: "tok-registered-boss", hidden: false }
    };
    globalThis.canvas = {
      scene: { id: "scene-1" },
      tokens: { get: (id) => (id === "tok-registered-boss" ? bossToken : null), placeables: [bossToken] }
    };

    await manager.saveEncounter(
      createDefaultEncounter({
        name: "Registered Boss",
        bossTokenId: "tok-registered-boss",
        bossActorUuid: bossActor.uuid,
        timing: { introDurationMs: 0 },
        combat: { showInitiativeHandoff: true },
        triggers: { onCombatStart: true }
      })
    );

    // Non-boss monster combat must be ignored
    const nonBossResult = await manager.handleCombatStart({
      combatants: [
        { tokenId: "tok-goblin", actorId: "gob-1", actor: { uuid: "Actor.gob-1", id: "gob-1", hasPlayerOwner: false } }
      ]
    });
    assert.equal(nonBossResult, null);
    assert.equal(manager.getState().status, ENCOUNTER_STATES.IDLE);

    // Registered boss combat launches directly into ACTIVE (skipping initiative stage)
    const bossResult = await manager.handleCombatStart({
      combatants: [{ tokenId: "tok-registered-boss", actorId: bossActor.id, actor: bossActor }]
    });
    assert.ok(bossResult);
    assert.equal(bossResult.status, ENCOUNTER_STATES.ACTIVE);
    assert.equal(calls.overlays.some((c) => c.op === "showInitiativeStage"), false);
  } finally {
    globalThis.canvas = prevCanvas;
  }
});

test("handleTokenUpdate triggers on Boss reveal and on player entering Scene Region (ignoring NPCs and single-fire)", async () => {
  const { manager } = createTestHarness();
  const prevCanvas = globalThis.canvas;

  try {
    const bossActor = makeBossActor(180, 180);
    const bossToken = {
      id: "tok-reveal-boss",
      actor: bossActor,
      document: { id: "tok-reveal-boss", hidden: false }
    };

    const testPoints = [];
    const mockRegion = {
      id: "reg-throne",
      testPoint(pt) {
        testPoints.push(pt);
        return pt.x >= 500 && pt.y >= 500;
      }
    };

    globalThis.canvas = {
      grid: { size: 100 },
      scene: {
        id: "scene-throne",
        regions: new Map([["reg-throne", mockRegion]])
      },
      tokens: {
        get: (id) => (id === "tok-reveal-boss" ? bossToken : null),
        placeables: [bossToken]
      }
    };

    const saved = await manager.saveEncounter(
      createDefaultEncounter({
        name: "Region & Reveal Boss",
        bossTokenId: "tok-reveal-boss",
        bossActorUuid: bossActor.uuid,
        timing: { introDurationMs: 0 },
        combat: { showInitiativeHandoff: false },
        triggers: { onTokenReveal: true, sceneRegionId: "reg-throne" }
      })
    );

    // 1. Token reveal trigger
    const revealRes = await manager.handleTokenUpdate(
      { id: "tok-reveal-boss", actorId: bossActor.id, actor: bossActor },
      { hidden: false }
    );
    assert.equal(revealRes?.status, ENCOUNTER_STATES.ACTIVE);

    await manager.stopEncounter();

    // 2. NPC movement inside region must be ignored
    const npcMove = await manager.handleTokenUpdate(
      { id: "tok-npc", width: 1, height: 1, x: 500, y: 500, actor: { hasPlayerOwner: false } },
      { x: 550, y: 550 }
    );
    assert.equal(npcMove, null);
    assert.equal(manager.getState().status, ENCOUNTER_STATES.IDLE);

    // 3. Player movement into region triggers once
    const playerEnter = await manager.handleTokenUpdate(
      { id: "tok-pc", width: 1, height: 1, x: 100, y: 100, elevation: 0, actor: { hasPlayerOwner: true } },
      { x: 500, y: 500 }
    );
    assert.equal(playerEnter?.encounterId, saved.id);
    assert.equal(playerEnter?.status, ENCOUNTER_STATES.ACTIVE);
    assert.deepEqual(testPoints.at(-1), { x: 550, y: 550, elevation: 0 });

    await manager.stopEncounter();

    // 4. Subsequent player entry into same region is guarded by single-fire _firedRegionTriggers
    const secondEnter = await manager.handleTokenUpdate(
      { id: "tok-pc", width: 1, height: 1, x: 500, y: 500, elevation: 0, actor: { hasPlayerOwner: true } },
      { x: 520, y: 520 }
    );
    assert.equal(secondEnter, null);
    assert.equal(manager.getState().status, ENCOUNTER_STATES.IDLE);
  } finally {
    globalThis.canvas = prevCanvas;
  }
});

test("handleActorUpdate when idle triggers encounter on first damage when triggers.onFirstDamage is true", async () => {
  const { manager } = createTestHarness();
  const prevCanvas = globalThis.canvas;

  try {
    const bossActor = makeBossActor(120, 120);
    const bossToken = { id: "tok-dmg-boss", actor: bossActor, document: { id: "tok-dmg-boss", hidden: false } };
    bossActor.token = { id: "tok-dmg-boss" };

    globalThis.canvas = {
      scene: { id: "scene-1" },
      tokens: { get: (id) => (id === "tok-dmg-boss" ? bossToken : null), placeables: [bossToken] }
    };

    await manager.saveEncounter(
      createDefaultEncounter({
        name: "Ambush Boss",
        bossTokenId: "tok-dmg-boss",
        bossActorUuid: bossActor.uuid,
        timing: { introDurationMs: 0 },
        combat: { showInitiativeHandoff: false },
        triggers: { onFirstDamage: true }
      })
    );

    // Non-HP update while at full HP should NOT trigger
    const noDmg = await manager.handleActorUpdate(bossActor, { name: "Renamed" });
    assert.equal(noDmg, null);

    // First damage triggers encounter
    bossActor.system.attributes.hp.value = 105;
    const onDmg = await manager.handleActorUpdate(bossActor, {
      system: { attributes: { hp: { value: 105 } } }
    });
    assert.equal(onDmg?.status, ENCOUNTER_STATES.ACTIVE);
    assert.equal(onDmg?.hp.value, 105);
  } finally {
    globalThis.canvas = prevCanvas;
  }
});

test("createTriggerMacro creates a Foundry script macro calling api.triggerBoss and assigns hotbar", async () => {
  const { manager } = createTestHarness();
  const prevMacro = globalThis.Macro;
  const prevGame = globalThis.game;

  try {
    const createdPayloads = [];
    const hotbarCalls = [];

    globalThis.Macro = {
      async create(data) {
        createdPayloads.push(data);
        return { id: "macro-boss-1", ...data };
      }
    };
    globalThis.game = {
      user: {
        isGM: true,
        hotbar: { 1: "occupied", 2: null },
        async assignHotbarMacro(macro, slot) {
          hotbarCalls.push({ macroId: macro.id, slot });
        }
      }
    };

    const saved = await manager.saveEncounter(
      createDefaultEncounter({
        name: "Macro Boss",
        narrative: { title: "Ignis Rex" },
        look: { artPath: "tokens/ignis.webp" }
      })
    );

    const macro = await manager.createTriggerMacro(saved.id);
    assert.equal(macro.id, "macro-boss-1");
    assert.equal(createdPayloads.length, 1);
    assert.equal(createdPayloads[0].type, "script");
    assert.ok(createdPayloads[0].command.includes(`api.triggerBoss("${saved.id}")`));
    assert.deepEqual(hotbarCalls, [{ macroId: "macro-boss-1", slot: 2 }]);
  } finally {
    globalThis.Macro = prevMacro;
    globalThis.game = prevGame;
  }
});

test("SFX cues (arrival, phase, mythic, victory, reinforcements) fire via audio.playSfx and broadcast SOCKET_EVENTS.PLAY_SFX", async () => {
  const { manager, calls } = createTestHarness();
  const actor = makeBossActor(100, 100);
  const tokenDocs = new Map([
    ["r-1", { id: "r-1", actorId: "a-1", hidden: true, x: 10, y: 20, async update(p) { Object.assign(this, p); } }]
  ]);
  const mockScene = { id: "scene-1", tokens: { get: (id) => tokenDocs.get(id) ?? null } };

  const encounter = createDefaultEncounter({
    name: "SFX Boss",
    bossActorUuid: actor.uuid,
    timing: { introDurationMs: 0, placementMode: "existing" },
    combat: {
      showInitiativeHandoff: false,
      reinforcements: [{ id: "w1", name: "Minions", tokenIds: ["r-1"], revealed: false }]
    },
    effects: { arrivalPreset: "hellbreach" },
    barAndPhases: {
      phases: [{ id: "p1", name: "Frenzy", hpPercent: 50, effectPreset: "magma-burst" }],
      mythic: { enabled: true, triggerAtZero: true, newMaxHp: 150, arrivalPreset: "solar-flare" }
    }
  });

  await manager.startEncounter(encounter, { actor });
  await manager.processHpUpdate({ value: 40, max: 100, percent: 40 }, { actor });
  await manager.summonReinforcement("w1", { scene: mockScene });
  await manager.processHpUpdate({ value: 0, max: 100, percent: 0 }, { actor });
  await manager.processHpUpdate({ value: 0, max: 150, percent: 0 }, { actor });

  const sfxCuesCalled = calls.audio
    .filter((c) => c.op === "playSfx")
    .map((c) => c.cueName);
  const sfxBroadcasts = calls.socket
    .filter((s) => s.event === "PLAY_SFX")
    .map((s) => s.payload.cueName);

  for (const expectedCue of ["arrival", "phase", "reinforcements", "mythic", "victory"]) {
    assert.ok(sfxCuesCalled.includes(expectedCue), `Expected audio.playSfx("${expectedCue}")`);
    assert.ok(sfxBroadcasts.includes(expectedCue), `Expected SOCKET_EVENTS.PLAY_SFX("${expectedCue}")`);
  }
});

test("Legendary Actions/Resistances spend/recharge and automatic Lair Action at Initiative 20", async () => {
  const { manager, calls } = createTestHarness();
  const bossActor = {
    id: "boss-leg-1",
    uuid: "Actor.boss-leg-1",
    name: "Ancient Dragon",
    system: {
      attributes: { hp: { value: 300, max: 300, temp: 0 } },
      resources: {
        legact: { value: 3, max: 3 },
        legres: { value: 3, max: 3 }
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

  const encounter = createDefaultEncounter({
    name: "Legendary Dragon",
    bossTokenId: "tok-leg-boss",
    bossActorUuid: bossActor.uuid,
    timing: { introDurationMs: 0, placementMode: "existing" },
    combat: { showInitiativeHandoff: false },
    legendary: {
      enabled: true,
      syncFrom5e: true,
      actionsMax: 3,
      resistancesMax: 3,
      autoRechargeOnBossTurn: true,
      showOnBossBar: true,
      lairActionEnabled: true,
      lairInitiative: 20,
      lairTitle: "Volcanic Eruption",
      lairSubtitle: "Magma bursts from the cavern floor!",
      lairEffectPreset: "magma-burst"
    }
  });

  await manager.startEncounter(encounter, { actor: bossActor });
  assert.deepEqual(manager.getState().legendary.actions, { value: 3, max: 3 });
  assert.deepEqual(manager.getState().legendary.resistances, { value: 3, max: 3 });

  // Spend 2 Legendary Actions and 1 Legendary Resistance
  await manager.setLegendaryAction(1);
  await manager.setLegendaryResistance(2);
  assert.equal(bossActor.system.resources.legact.value, 1);
  assert.equal(bossActor.system.resources.legres.value, 2);
  assert.equal(manager.getState().legendary.actions.value, 1);
  assert.equal(manager.getState().legendary.resistances.value, 2);

  const mockCombat = {
    round: 1,
    turn: 1,
    turns: [
      { id: "c-fast", tokenId: "tok-pc-fast", initiative: 22, actor: { hasPlayerOwner: true } },
      { id: "c-slow", tokenId: "tok-pc-slow", initiative: 14, actor: { hasPlayerOwner: true } },
      { id: "c-boss", tokenId: "tok-leg-boss", initiative: 10, actor: bossActor }
    ]
  };

  // Turn crosses from Init 22 -> Init 14: triggers Lair Action (Init 20) once for Round 1
  await manager.handleCombatTurnChange(
    mockCombat,
    { round: 1, turn: 0, combatantId: "c-fast" },
    { round: 1, turn: 1, combatantId: "c-slow" }
  );

  const lairAnnouncements = calls.overlays.filter(
    (c) => c.op === "announcePhase" && c.phase.isLair === true
  );
  assert.equal(lairAnnouncements.length, 1);
  assert.equal(lairAnnouncements[0].phase.name, "Volcanic Eruption");
  assert.ok(calls.audio.some((a) => a.op === "playSfx" && a.cueName === "lair"));
  assert.ok(calls.socket.some((s) => s.event === "TRIGGER_LAIR_ACTION"));

  // Turn advances to Boss (Init 10): recharges Legendary Actions back to 3, does NOT re-trigger Lair Action in Round 1
  mockCombat.turn = 2;
  await manager.handleCombatTurnChange(
    mockCombat,
    { round: 1, turn: 1, combatantId: "c-slow" },
    { round: 1, turn: 2, combatantId: "c-boss" }
  );
  assert.equal(bossActor.system.resources.legact.value, 3);
  assert.equal(manager.getState().legendary.actions.value, 3);
  assert.equal(
    calls.overlays.filter((c) => c.op === "announcePhase" && c.phase.isLair === true).length,
    1
  );
});

test("Initiative stage onRoll(payloadObj) & onRollNpcs({ npcIds, rollMode }) roll boss initiative and sync Combat Tracker", async () => {
  const setInitiativeCalls = [];
  const prevGame = globalThis.game;
  const prevRoll = globalThis.Roll;

  globalThis.game = {
    user: { id: "gm-user", isGM: true },
    combat: {
      started: false,
      combatants: [
        { id: "c-boss", tokenId: "tok-boss-init", actorId: "boss-init-1", actor: { uuid: "Actor.boss-init-1" } },
        { id: "c-pc", tokenId: "tok-pc-init", actorId: "pc-1", actor: { uuid: "Actor.pc-1", hasPlayerOwner: true } }
      ],
      async setInitiative(combatantId, val) {
        setInitiativeCalls.push({ combatantId, val });
      }
    }
  };

  globalThis.Roll = class MockRoll {
    constructor(formula) {
      this.formula = formula;
      this.dice = [];
      this.total = 0;
    }
    async evaluate() {
      if (this.formula.startsWith("2d20kh")) {
        this.dice = [{ results: [{ result: 6, active: false, discarded: true }, { result: 18, active: true }] }];
        this.total = 22;
      } else if (this.formula.startsWith("2d20kl")) {
        this.dice = [{ results: [{ result: 5, active: true }, { result: 17, active: false, discarded: true }] }];
        this.total = 9;
      } else {
        this.dice = [{ results: [{ result: 14, active: true }] }];
        this.total = 18;
      }
      return this;
    }
  };

  try {
    const { manager, calls } = createTestHarness();
    const bossActor = {
      id: "boss-init-1",
      uuid: "Actor.boss-init-1",
      name: "Vorgath, the Iron Sovereign",
      system: {
        attributes: {
          hp: { value: 200, max: 200, temp: 0 },
          init: { bonus: "", mod: 4 }
        }
      }
    };

    const encounter = createDefaultEncounter({
      name: "Iron Sovereign Fight",
      bossTokenId: "tok-boss-init",
      bossActorUuid: bossActor.uuid,
      timing: { introDurationMs: 0, placementMode: "existing" },
      combat: {
        initiativeMode: "stage",
        showInitiativeHandoff: true,
        publicMonsterRolls: true
      }
    });

    await manager.startEncounter(encounter, { actor: bossActor });
    assert.equal(manager.getState().status, ENCOUNTER_STATES.INITIATIVE);

    const stageShowCall = calls.overlays.find((c) => c.op === "showInitiativeStage");
    assert.ok(stageShowCall);
    assert.ok(typeof stageShowCall.opts.onRoll === "function");

    // Simulate InitiativeStageOverlay clicking the 3D d20 with a single payload object and no explicit target (defaults to Boss)
    await stageShowCall.opts.onRoll({
      mode: "advantage",
      advantage: true,
      disadvantage: false,
      manualValue: null,
      combatantId: null
    });

    let stageUpdate = calls.overlays.findLast((c) => c.op === "updateInitiativeStage")?.state;
    assert.equal(stageUpdate.lastRoll, 22);
    assert.equal(stageUpdate.lastRollDie, 18);
    assert.ok(stageUpdate.lastRollBreakdown.includes("18"));
    assert.ok(stageUpdate.lastRollSeq >= 1);
    assert.equal(
      setInitiativeCalls.at(-1)?.combatantId,
      "c-boss"
    );
    assert.equal(setInitiativeCalls.at(-1)?.val, 22);

    // Simulate Roll Selected NPCs button with { npcIds, rollMode } (re-rolling Boss in disadvantage)
    await stageShowCall.opts.onRollNpcs({
      npcIds: ["tok-boss-init"],
      rollMode: "disadvantage"
    });
    stageUpdate = calls.overlays.findLast((c) => c.op === "updateInitiativeStage")?.state;
    assert.equal(stageUpdate.lastRoll, 9);
    assert.equal(stageUpdate.lastRollDie, 5);
    assert.equal(setInitiativeCalls.at(-1)?.val, 9);

    // Simulate manual tabletop entry
    await stageShowCall.opts.onRoll({
      participantId: "tok-boss-init",
      rollMode: "normal",
      manualValue: 19
    });
    stageUpdate = calls.overlays.findLast((c) => c.op === "updateInitiativeStage")?.state;
    assert.equal(stageUpdate.lastRoll, 19);
    assert.ok(stageUpdate.lastRollBreakdown.includes("Manual = 19"));
    assert.equal(setInitiativeCalls.at(-1)?.val, 19);
  } finally {
    globalThis.game = prevGame;
    globalThis.Roll = prevRoll;
  }
});

test("beginCombat sets terrain and broadcasts SET_TERRAIN (and previewTerrain falls back to theme default)", async () => {
  const { manager, calls } = createTestHarness();
  const bossActor = makeBossActor(180, 180);
  const bossToken = {
    id: "tok-terrain-boss",
    center: { x: 450, y: 650 },
    document: { id: "tok-terrain-boss", hidden: false }
  };

  // 1. Default encounter gets theme-matched terrain ("prism" -> "arcane-runes") and broadcasts SET_TERRAIN
  const prismEncounter = createDefaultEncounter({
    name: "Astral Titan",
    bossTokenId: bossToken.id,
    bossActorUuid: bossActor.uuid,
    look: { theme: "prism", effectIntensity: 1.4 },
    timing: { introDurationMs: 0, placementMode: "existing" },
    combat: { showInitiativeHandoff: false }
  });
  assert.equal(prismEncounter.effects.terrainPreset, "arcane-runes");

  await manager.startEncounter(prismEncounter, { actor: bossActor, token: bossToken });

  const terrainCall = calls.fx.find((c) => c.op === "setTerrain");
  assert.ok(terrainCall, "beginCombat should call fx.setTerrain");
  assert.equal(terrainCall.presetId, "arcane-runes");
  assert.equal(terrainCall.tokenId, "tok-terrain-boss");
  assert.equal(terrainCall.x, 450);
  assert.equal(terrainCall.y, 650);
  assert.equal(terrainCall.intensity, 1.4);

  const terrainBroadcast = calls.socket.find((s) => s.event === SOCKET_EVENTS.SET_TERRAIN);
  assert.ok(terrainBroadcast, "beginCombat should broadcast SET_TERRAIN");
  assert.equal(terrainBroadcast.payload.presetId, "arcane-runes");
  assert.equal(terrainBroadcast.payload.x, 450);
  assert.equal(terrainBroadcast.payload.y, 650);

  // 2. Explicit opt-out terrainPreset: "" skips beginCombat terrain, while previewTerrain() falls back to theme default
  const clearedHarness = createTestHarness();
  const requiemEncounter = createDefaultEncounter({
    name: "Opt-out Lich",
    bossTokenId: bossToken.id,
    bossActorUuid: bossActor.uuid,
    look: { theme: "requiem", effectIntensity: 1.1 },
    effects: { terrainPreset: "" },
    timing: { introDurationMs: 0, placementMode: "existing" },
    combat: { showInitiativeHandoff: false },
    barAndPhases: {
      phases: [{ id: "p-frost", name: "Frost", hpPercent: 50, terrainPreset: "frost-rime" }]
    }
  });
  assert.equal(requiemEncounter.effects.terrainPreset, "");

  await clearedHarness.manager.startEncounter(requiemEncounter, { actor: bossActor, token: bossToken });
  assert.equal(clearedHarness.calls.fx.filter((c) => c.op === "setTerrain").length, 0);

  await clearedHarness.manager.previewTerrain();
  const previewTerrainCall = clearedHarness.calls.fx.find((c) => c.op === "setTerrain");
  assert.ok(previewTerrainCall, "previewTerrain should fall back to theme default when terrainPreset is empty");
  assert.equal(previewTerrainCall.presetId, getDefaultTerrainForTheme("requiem"));
  assert.equal(previewTerrainCall.presetId, "void-corrupt");
  assert.equal(
    clearedHarness.calls.socket.filter((s) => s.event === SOCKET_EVENTS.SET_TERRAIN).length,
    1
  );

  // 3. triggerPhase forwards tokenId, x, y, intensity in fx.setTerrain and TRIGGER_PHASE phaseData
  await clearedHarness.manager.triggerPhase("p-frost");
  const phaseTerrainCall = clearedHarness.calls.fx.findLast((c) => c.op === "setTerrain");
  assert.equal(phaseTerrainCall.presetId, "frost-rime");
  assert.equal(phaseTerrainCall.tokenId, "tok-terrain-boss");
  assert.equal(phaseTerrainCall.x, 450);
  assert.equal(phaseTerrainCall.y, 650);

  const phaseBroadcast = clearedHarness.calls.socket.findLast((s) => s.event === SOCKET_EVENTS.TRIGGER_PHASE);
  assert.equal(phaseBroadcast.payload.phaseData.terrainPreset, "frost-rime");
  assert.equal(phaseBroadcast.payload.phaseData.tokenId, "tok-terrain-boss");
  assert.equal(phaseBroadcast.payload.phaseData.x, 450);
  assert.equal(phaseBroadcast.payload.phaseData.y, 650);
  assert.equal(phaseBroadcast.payload.phaseData.intensity, 1.1);
});

test("stopEncounter ends the active Foundry Combat unless endFoundryCombat is false or previewOnly", async () => {
  let deleteCount = 0;
  const mockCombat = {
    id: "combat-stop-1",
    started: true,
    combatants: [],
    async startCombat() {
      this.started = true;
    },
    async delete() {
      deleteCount += 1;
      return this;
    }
  };

  const prevGame = globalThis.game;
  const prevCombat = globalThis.Combat;
  globalThis.Combat = {
    async create() {
      return mockCombat;
    }
  };
  globalThis.game = {
    user: { id: "gm-1", isGM: true },
    combat: mockCombat,
    combats: {
      active: mockCombat,
      get: (id) => (id === mockCombat.id && deleteCount === 0 ? mockCombat : null)
    }
  };

  try {
    const actor = makeBossActor(120, 120);
    const enc = createDefaultEncounter({
      name: "Stop Combat Boss",
      bossActorUuid: actor.uuid,
      timing: { introDurationMs: 0, placementMode: "existing" },
      combat: { showInitiativeHandoff: false }
    });

    // 1. Default stopEncounter() ends Foundry combat cleanly
    const h1 = createTestHarness();
    await h1.manager.startEncounter(enc, { actor });
    assert.equal(h1.manager.getState().status, ENCOUNTER_STATES.ACTIVE);

    await h1.manager.stopEncounter();
    assert.equal(deleteCount, 1);
    assert.equal(h1.manager.getState().status, ENCOUNTER_STATES.IDLE);
    assert.ok(h1.calls.socket.some((s) => s.event === SOCKET_EVENTS.STOP_ENCOUNTER));
    assert.ok(h1.calls.overlays.some((c) => c.op === "hideAll"));

    // 2. stopEncounter({ endFoundryCombat: false }) leaves Foundry combat intact
    deleteCount = 0;
    const h2 = createTestHarness();
    await h2.manager.startEncounter(enc, { actor });
    await h2.manager.stopEncounter({ endFoundryCombat: false });
    assert.equal(deleteCount, 0);
    assert.equal(h2.manager.getState().status, ENCOUNTER_STATES.IDLE);

    // 3. previewOnly stopEncounter() does NOT delete Foundry combat
    deleteCount = 0;
    const h3 = createTestHarness();
    await h3.manager.startEncounter(enc, { actor, previewOnly: true });
    await h3.manager.stopEncounter();
    assert.equal(deleteCount, 0);
    assert.equal(h3.manager.getState().status, ENCOUNTER_STATES.IDLE);
  } finally {
    globalThis.game = prevGame;
    globalThis.Combat = prevCombat;
  }
});

test("handleTokenUpdate moving Boss token calls fx.moveTerrain and broadcasts MOVE_TERRAIN when terrainFollowsBoss is true", async () => {
  const { manager, calls } = createTestHarness();
  const moveTerrainCalls = [];
  manager.fx.moveTerrain = (opts) => {
    moveTerrainCalls.push(opts);
    return true;
  };

  const prevCanvas = globalThis.canvas;
  globalThis.canvas = {
    grid: { size: 100 },
    tokens: { get: () => null, placeables: [] }
  };

  try {
    const bossActor = makeBossActor(150, 150);
    const bossToken = {
      id: "tok-move-boss",
      x: 100,
      y: 100,
      w: 200,
      h: 200,
      center: { x: 200, y: 200 },
      document: { id: "tok-move-boss", hidden: false }
    };

    const encFollow = createDefaultEncounter({
      name: "Moving Boss",
      bossTokenId: "tok-move-boss",
      bossActorUuid: bossActor.uuid,
      timing: { introDurationMs: 0, placementMode: "existing" },
      combat: { showInitiativeHandoff: false },
      effects: { terrainFollowsBoss: true }
    });

    await manager.startEncounter(encFollow, { actor: bossActor, token: bossToken });

    await manager.handleTokenUpdate(
      { id: "tok-move-boss", x: 100, y: 100, width: 2, height: 2 },
      { x: 400, y: 500 }
    );

    assert.equal(moveTerrainCalls.length, 1);
    assert.deepEqual(moveTerrainCalls[0], { x: 500, y: 600, tokenId: "tok-move-boss" });
    const moveBroadcast = calls.socket.find((s) => s.event === SOCKET_EVENTS.MOVE_TERRAIN);
    assert.ok(moveBroadcast);
    assert.deepEqual(moveBroadcast.payload, { x: 500, y: 600, tokenId: "tok-move-boss" });

    // Non-boss token must not trigger moveTerrain
    await manager.handleTokenUpdate(
      { id: "tok-other", x: 100, y: 100, width: 1, height: 1 },
      { x: 200, y: 200 }
    );
    assert.equal(moveTerrainCalls.length, 1);

    // When terrainFollowsBoss is false, moving boss token must not call moveTerrain
    await manager.stopEncounter();
    const encStatic = createDefaultEncounter({
      ...encFollow,
      effects: { terrainFollowsBoss: false }
    });
    await manager.startEncounter(encStatic, { actor: bossActor, token: bossToken });
    await manager.handleTokenUpdate(
      { id: "tok-move-boss", x: 100, y: 100, width: 2, height: 2 },
      { x: 600, y: 700 }
    );
    assert.equal(moveTerrainCalls.length, 1);
  } finally {
    globalThis.canvas = prevCanvas;
  }
});

test("triggerTelegraph and clearTelegraphs invoke fx methods, fire lair SFX, and broadcast socket events", async () => {
  const { manager, calls } = createTestHarness();
  const telegraphCalls = [];
  let clearCount = 0;
  const sfxCalls = [];

  manager.fx.playTelegraph = (opts) => {
    telegraphCalls.push(opts);
    return { stop() {}, finished: Promise.resolve() };
  };
  manager.fx.clearTelegraphs = () => {
    clearCount += 1;
  };
  manager.audio.playSfx = async (cueName, opts) => {
    sfxCalls.push({ cueName, opts });
    return true;
  };

  const bossActor = makeBossActor(200, 200);
  const bossToken = {
    id: "tok-tele-boss",
    center: { x: 350, y: 450 },
    document: { id: "tok-tele-boss", hidden: false, rotation: 90 }
  };

  const enc = createDefaultEncounter({
    name: "Telegraph Boss",
    bossTokenId: "tok-tele-boss",
    bossActorUuid: bossActor.uuid,
    timing: { introDurationMs: 0, placementMode: "existing" },
    combat: { showInitiativeHandoff: false }
  });

  await manager.startEncounter(enc, { actor: bossActor, token: bossToken });

  const handle = await manager.triggerTelegraph({
    shape: "cone",
    radius: 300,
    angle: 75,
    label: "Dragon Breath",
    color: "#ff4500"
  });

  assert.ok(handle);
  assert.equal(telegraphCalls.length, 1);
  assert.equal(telegraphCalls[0].shape, "cone");
  assert.equal(telegraphCalls[0].x, 350);
  assert.equal(telegraphCalls[0].y, 450);
  assert.equal(telegraphCalls[0].direction, 180);
  assert.equal(telegraphCalls[0].radius, 300);
  assert.equal(telegraphCalls[0].angle, 75);
  assert.equal(telegraphCalls[0].label, "Dragon Breath");

  const teleBroadcast = calls.socket.find((s) => s.event === SOCKET_EVENTS.PLAY_TELEGRAPH);
  assert.ok(teleBroadcast);
  assert.equal(teleBroadcast.payload.shape, "cone");
  assert.equal(teleBroadcast.payload.direction, 180);
  assert.ok(sfxCalls.some((s) => s.cueName === "lair"));

  await manager.clearTelegraphs();
  assert.equal(clearCount, 1);
  assert.ok(calls.socket.some((s) => s.event === SOCKET_EVENTS.CLEAR_TELEGRAPHS));
});

test("scene darknessLevel and weather snapshot, update on combat/phase, and auto-restore on stopEncounter (skipped in previewOnly)", async () => {
  const sceneUpdates = [];
  const panCalls = [];
  const mockScene = {
    id: "scene-atmos-1",
    environment: { darknessLevel: 0.1 },
    weather: "rain",
    async update(patch) {
      sceneUpdates.push(patch);
      if ("environment.darknessLevel" in patch) {
        this.environment.darknessLevel = patch["environment.darknessLevel"];
      }
      if ("weather" in patch) {
        this.weather = patch.weather;
      }
    }
  };

  const prevCanvas = globalThis.canvas;
  globalThis.canvas = {
    scene: mockScene,
    photosensitiveMode: false,
    tokens: { get: () => null, placeables: [] },
    async animatePan(opts) {
      panCalls.push(opts);
    }
  };

  try {
    const bossActor = makeBossActor(100, 100);
    const bossToken = {
      id: "tok-atmos-boss",
      center: { x: 500, y: 600 },
      document: { id: "tok-atmos-boss", hidden: false }
    };

    const enc = createDefaultEncounter({
      name: "Atmosphere Boss",
      bossTokenId: "tok-atmos-boss",
      bossActorUuid: bossActor.uuid,
      timing: { introDurationMs: 0, placementMode: "existing" },
      combat: { showInitiativeHandoff: false },
      effects: {
        darknessLevel: 0.65,
        weather: "embers",
        cameraFocusOnPhase: true
      },
      barAndPhases: {
        phases: [
          {
            id: "p-dark",
            name: "Eclipse",
            hpPercent: 50,
            darknessLevel: 0.95,
            weather: "storm"
          }
        ]
      }
    });

    // 1. previewOnly must NOT touch scene.update
    const previewHarness = createTestHarness();
    await previewHarness.manager.startEncounter(enc, { previewOnly: true, actor: bossActor, token: bossToken });
    await previewHarness.manager.triggerPhase("p-dark");
    await previewHarness.manager.stopEncounter();
    assert.equal(sceneUpdates.length, 0);
    panCalls.length = 0;

    // 2. Live encounter snapshots (0.1 / "rain"), updates on beginCombat & triggerPhase, pans camera, and restores on stopEncounter
    const liveHarness = createTestHarness();
    await liveHarness.manager.startEncounter(enc, { previewOnly: false, actor: bossActor, token: bossToken });
    assert.equal(mockScene.environment.darknessLevel, 0.65);
    assert.equal(mockScene.weather, "embers");

    await liveHarness.manager.triggerPhase("p-dark");
    assert.equal(mockScene.environment.darknessLevel, 0.95);
    assert.equal(mockScene.weather, "storm");
    const phasePan = panCalls.find((p) => p.scale === 1.15);
    assert.ok(phasePan, "triggerPhase should call animatePan with scale 1.15");
    assert.equal(phasePan.x, 500);
    assert.equal(phasePan.y, 600);
    assert.ok(liveHarness.calls.socket.some((s) => s.event === SOCKET_EVENTS.CAMERA_FOCUS));

    await liveHarness.manager.stopEncounter();
    assert.equal(mockScene.environment.darknessLevel, 0.1);
    assert.equal(mockScene.weather, "rain");
    assert.deepEqual(sceneUpdates.at(-1), {
      "environment.darknessLevel": 0.1,
      weather: "rain"
    });
  } finally {
    globalThis.canvas = prevCanvas;
  }
});
