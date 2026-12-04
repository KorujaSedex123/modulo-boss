import test from "node:test";
import assert from "node:assert/strict";
import {
  FX_CATALOG,
  SHADER_TYPES,
  getPresetById,
  getPresetsByCategory
} from "../scripts/fx/shader-presets.mjs";
import { BossFxEngine } from "../scripts/fx/index.mjs";

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
const REQUIRED_FIELDS = [
  "id",
  "name",
  "category",
  "shaderType",
  "primaryColor",
  "secondaryColor",
  "speed",
  "scale",
  "flashIntensity",
  "description"
];

test("FX_CATALOG has exact preset counts (24 + 20 + 6 + 24 = 74)", () => {
  assert.equal(FX_CATALOG.arrivals.length, 24);
  assert.equal(FX_CATALOG.phases.length, 20);
  assert.equal(FX_CATALOG.terrains.length, 6);
  assert.equal(FX_CATALOG.defeats.length, 24);

  const total =
    FX_CATALOG.arrivals.length +
    FX_CATALOG.phases.length +
    FX_CATALOG.terrains.length +
    FX_CATALOG.defeats.length;
  assert.equal(total, 74);
});

test("Every preset has unique ID, valid hex colors, valid shaderType, and required fields", () => {
  const seenIds = new Set();

  for (const [category, presets] of Object.entries(FX_CATALOG)) {
    for (const preset of presets) {
      for (const field of REQUIRED_FIELDS) {
        assert.ok(field in preset, `Missing field '${field}' in preset '${preset.id}'`);
      }

      assert.equal(typeof preset.id, "string");
      assert.ok(preset.id.length > 0);
      assert.ok(!seenIds.has(preset.id), `Duplicate preset ID: ${preset.id}`);
      seenIds.add(preset.id);

      assert.equal(preset.category, category);
      assert.equal(typeof preset.name, "string");
      assert.ok(preset.name.length > 0);
      assert.equal(typeof preset.description, "string");
      assert.ok(preset.description.length > 0);

      assert.ok(
        SHADER_TYPES.includes(preset.shaderType),
        `Invalid shaderType '${preset.shaderType}' on preset '${preset.id}'`
      );
      assert.match(preset.primaryColor, HEX_COLOR_RE, `Invalid primaryColor on '${preset.id}'`);
      assert.match(preset.secondaryColor, HEX_COLOR_RE, `Invalid secondaryColor on '${preset.id}'`);

      assert.equal(typeof preset.speed, "number");
      assert.ok(Number.isFinite(preset.speed) && preset.speed > 0);
      assert.equal(typeof preset.scale, "number");
      assert.ok(Number.isFinite(preset.scale) && preset.scale > 0);
      assert.equal(typeof preset.flashIntensity, "number");
      assert.ok(
        Number.isFinite(preset.flashIntensity) &&
          preset.flashIntensity >= 0 &&
          preset.flashIntensity <= 1
      );
    }
  }

  assert.equal(seenIds.size, 74);
});

test("getPresetById returns matching preset or null", () => {
  const hellbreach = getPresetById("hellbreach");
  assert.ok(hellbreach);
  assert.equal(hellbreach.category, "arrivals");
  assert.equal(hellbreach.name, "Hellbreach");

  const mythic = getPresetById("mythic-awakening");
  assert.ok(mythic);
  assert.equal(mythic.category, "phases");

  const terrain = getPresetById("magma-cracks");
  assert.ok(terrain);
  assert.equal(terrain.category, "terrains");

  const defeat = getPresetById("silence-fall");
  assert.ok(defeat);
  assert.equal(defeat.category, "defeats");

  assert.equal(getPresetById("nonexistent-preset"), null);
  assert.equal(getPresetById(""), null);
  assert.equal(getPresetById(null), null);
});

test("getPresetsByCategory supports singular and plural names and rejects unknown categories", () => {
  assert.equal(getPresetsByCategory("arrivals").length, 24);
  assert.equal(getPresetsByCategory("arrival").length, 24);
  assert.equal(getPresetsByCategory("phases").length, 20);
  assert.equal(getPresetsByCategory("phase").length, 20);
  assert.equal(getPresetsByCategory("terrains").length, 6);
  assert.equal(getPresetsByCategory("terrain").length, 6);
  assert.equal(getPresetsByCategory("defeats").length, 24);
  assert.equal(getPresetsByCategory("defeat").length, 24);

  assert.deepEqual(getPresetsByCategory("unknown"), []);
  assert.deepEqual(getPresetsByCategory(""), []);
  assert.deepEqual(getPresetsByCategory(undefined), []);
});

test("BossFxEngine.setTerrain places terrain at tokenElevation and sortLayer between TILES (500) and TOKENS (700)", () => {
  const prevCanvas = globalThis.canvas;
  const prevPixi = globalThis.PIXI;
  const prevPrimaryGroup = globalThis.PrimaryCanvasGroup;

  const primaryChildren = [];
  class MockContainer {
    constructor() {
      this.children = [];
      this.worldTransform = { a: 1, b: 0, tx: 0, ty: 0 };
    }
    addChild(child) {
      this.children.push(child);
      child.parent = this;
    }
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) this.children.splice(idx, 1);
    }
    destroy() {}
  }

  globalThis.PrimaryCanvasGroup = { SORT_LAYERS: { SCENE: 0, TILES: 500, TOKENS: 700 } };
  globalThis.PIXI = {
    Container: MockContainer,
    Graphics: class {
      clear() {}
      lineStyle() {}
      beginFill() {}
      drawCircle() {}
      endFill() {}
      moveTo() {}
      lineTo() {}
    }
  };
  globalThis.canvas = {
    photosensitiveMode: false,
    grid: { size: 100 },
    tokens: {
      get: (id) =>
        id === "boss-1"
          ? { id: "boss-1", w: 300, h: 300, center: { x: 450, y: 450 }, document: { elevation: 0 } }
          : null,
      controlled: [{ id: "ctrl-1", w: 200, h: 200, center: { x: 300, y: 300 }, document: { elevation: 15 } }]
    },
    primary: {
      sortableChildren: false,
      sortCalled: false,
      addChild(child) {
        primaryChildren.push(child);
        child.parent = this;
      },
      removeChild(child) {
        const idx = primaryChildren.indexOf(child);
        if (idx >= 0) primaryChildren.splice(idx, 1);
      },
      sortChildren() {
        this.sortCalled = true;
      }
    },
    app: {
      renderer: null,
      ticker: { add() {}, remove() {} }
    }
  };

  try {
    const fx = new BossFxEngine();
    fx.setTerrain({ presetId: "magma-cracks", tokenId: "boss-1" });
    assert.equal(primaryChildren.length, 1);
    const groundContainer = primaryChildren[0];
    assert.equal(groundContainer.elevation, 0);
    assert.ok(
      groundContainer.sortLayer > 500 && groundContainer.sortLayer < 700,
      `Expected sortLayer strictly between 500 and 700, got ${groundContainer.sortLayer}`
    );
    assert.equal(groundContainer.children[0].elevation, 0);
    assert.equal(groundContainer.children[0].sortLayer, groundContainer.sortLayer);
    assert.equal(globalThis.canvas.primary.sortCalled, true);

    // Falls back to controlled[0] when tokenId does not match a token on canvas
    fx.setTerrain({ presetId: "void-corrupt", tokenId: "missing-token" });
    assert.equal(primaryChildren.length, 1);
    assert.equal(primaryChildren[0].elevation, 15);
    assert.equal(primaryChildren[0].x, 300);
    assert.equal(primaryChildren[0].y, 300);

    fx.clearAll();
    assert.equal(primaryChildren.length, 0);
  } finally {
    globalThis.canvas = prevCanvas;
    globalThis.PIXI = prevPixi;
    globalThis.PrimaryCanvasGroup = prevPrimaryGroup;
  }
});
