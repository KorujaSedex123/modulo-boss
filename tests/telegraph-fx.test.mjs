import test from "node:test";
import assert from "node:assert/strict";
import {
  BossFxEngine,
  TELEGRAPH_SHAPES,
  normalizeTelegraphOptions,
  playTelegraphEffect
} from "../scripts/fx/index.mjs";

test("TELEGRAPH_SHAPES and normalizeTelegraphOptions enforce defaults and bounds", () => {
  assert.deepEqual(TELEGRAPH_SHAPES, ["circle", "cone", "line"]);

  const defaults = normalizeTelegraphOptions();
  assert.equal(defaults.shape, "circle");
  assert.equal(defaults.x, 0);
  assert.equal(defaults.y, 0);
  assert.equal(defaults.radius, 220);
  assert.equal(defaults.angle, 60);
  assert.equal(defaults.direction, 0);
  assert.equal(defaults.width, 100);
  assert.equal(defaults.length, 220 * 1.8);
  assert.equal(defaults.color, "#ef4444");
  assert.equal(defaults.accentColor, "#fbbf24");
  assert.equal(defaults.durationMs, 2600);
  assert.equal(defaults.label, "");
  assert.equal(defaults.elevation, 0);

  const clamped = normalizeTelegraphOptions({
    shape: "invalid-shape",
    angle: 500,
    durationMs: 50,
    radius: 300,
    label: "  Meteor  "
  });
  assert.equal(clamped.shape, "circle");
  assert.equal(clamped.angle, 360);
  assert.equal(clamped.durationMs, 400);
  assert.equal(clamped.length, 540);
  assert.equal(clamped.label, "Meteor");

  const minAngle = normalizeTelegraphOptions({ shape: "CONE", angle: 2 });
  assert.equal(minAngle.shape, "cone");
  assert.equal(minAngle.angle, 10);
});

test("BossFxEngine.playTelegraph and clearTelegraphs are safe headlessly without Foundry globals", async () => {
  const fx = new BossFxEngine();
  assert.equal(fx.moveTerrain({ x: 100, y: 200 }), false);

  const direct = playTelegraphEffect({ shape: "line", x: 10, y: 20 });
  assert.equal(direct.container, null);
  await direct.finished;

  const handle = fx.playTelegraph({ shape: "cone", x: 300, y: 400, durationMs: 1200 });
  assert.equal(typeof handle.stop, "function");
  await handle.finished;

  fx.clearTelegraphs();
  fx.clearAll();
});

test("BossFxEngine.moveTerrain updates active terrain coordinates and playTelegraph sorts above terrain (655) and cleans up", () => {
  const prevCanvas = globalThis.canvas;
  const prevPixi = globalThis.PIXI;
  const prevPrimaryGroup = globalThis.PrimaryCanvasGroup;

  const primaryChildren = [];
  let destroyedCount = 0;

  class MockContainer {
    constructor() {
      this.children = [];
      this.x = 0;
      this.y = 0;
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
    destroy() {
      destroyedCount++;
    }
  }

  class MockText {
    constructor(text, style) {
      this.text = text;
      this.style = style;
      this.anchor = { set() {} };
      this.x = 0;
      this.y = 0;
    }
  }

  globalThis.PrimaryCanvasGroup = { SORT_LAYERS: { SCENE: 0, TILES: 500, TOKENS: 700 } };
  globalThis.PIXI = {
    Container: MockContainer,
    Text: MockText,
    Graphics: class {
      clear() {}
      lineStyle() {}
      beginFill() {}
      drawCircle() {}
      endFill() {}
      moveTo() {}
      lineTo() {}
      arc() {}
      closePath() {}
    }
  };
  globalThis.canvas = {
    photosensitiveMode: false,
    grid: { size: 100 },
    tokens: {
      get: (id) =>
        id === "boss-1"
          ? {
              id: "boss-1",
              w: 200,
              h: 200,
              center: { x: 500, y: 600 },
              document: { elevation: 10, rotation: 90 }
            }
          : null,
      controlled: []
    },
    primary: {
      sortableChildren: false,
      addChild(child) {
        primaryChildren.push(child);
        child.parent = this;
      },
      removeChild(child) {
        const idx = primaryChildren.indexOf(child);
        if (idx >= 0) primaryChildren.splice(idx, 1);
      },
      sortChildren() {}
    },
    app: {
      renderer: null,
      ticker: { add() {}, remove() {} }
    }
  };

  try {
    const fx = new BossFxEngine();

    // Start terrain and move it with explicit coordinates and tokenId
    fx.setTerrain({ presetId: "magma-cracks", tokenId: "boss-1" });
    assert.equal(primaryChildren.length, 1);
    assert.equal(primaryChildren[0].x, 500);
    assert.equal(primaryChildren[0].y, 600);
    assert.equal(primaryChildren[0].sortLayer, 650);

    assert.equal(fx.moveTerrain({ x: 850, y: 920 }), true);
    assert.equal(primaryChildren[0].x, 850);
    assert.equal(primaryChildren[0].y, 920);

    assert.equal(fx.moveTerrain({ tokenId: "boss-1" }), true);
    assert.equal(primaryChildren[0].x, 500);
    assert.equal(primaryChildren[0].y, 600);

    // Play telegraphed cone with label (deriving direction from token rotation 90 + 90 = 180)
    fx.playTelegraph({ shape: "cone", tokenId: "boss-1", label: "Breath", durationMs: 2000 });
    assert.equal(primaryChildren.length, 2);
    const telegraphContainer = primaryChildren[1];
    assert.equal(telegraphContainer.elevation, 10);
    assert.equal(telegraphContainer.sortLayer, 655);
    assert.equal(telegraphContainer.children.length, 2);
    assert.equal(telegraphContainer.children[1].text, "Breath");

    // clearTelegraphs removes only telegraph, leaving terrain active
    fx.clearTelegraphs();
    assert.equal(primaryChildren.length, 1);
    assert.equal(destroyedCount, 1);

    // Play line and clearAll removes both
    fx.playTelegraph({ shape: "line", x: 200, y: 300, durationMs: 2000 });
    assert.equal(primaryChildren.length, 2);
    fx.clearAll();
    assert.equal(primaryChildren.length, 0);
    assert.equal(destroyedCount, 3);
  } finally {
    globalThis.canvas = prevCanvas;
    globalThis.PIXI = prevPixi;
    globalThis.PrimaryCanvasGroup = prevPrimaryGroup;
  }
});
