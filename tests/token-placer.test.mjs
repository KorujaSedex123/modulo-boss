import test from "node:test";
import assert from "node:assert/strict";
import {
  computeSnappedPlacement,
  placeBossTokenOnCanvas
} from "../scripts/fx/token-placer.mjs";
import { BossFxEngine } from "../scripts/fx/index.mjs";

test("computeSnappedPlacement handles 1x1, 2x2, and 3x3 bosses with default grid snapping", () => {
  // 1x1 boss (100x100): pointer near (540, 340) -> raw (490, 290) -> snap (500, 300), center (550, 350)
  const p1 = computeSnappedPlacement({
    pointerX: 540,
    pointerY: 340,
    gridSize: 100,
    widthUnits: 1,
    heightUnits: 1
  });
  assert.deepEqual(p1, {
    x: 500,
    y: 300,
    centerX: 550,
    centerY: 350,
    widthPx: 100,
    heightPx: 100
  });

  // 2x2 boss (200x200): pointer at (610, 420) -> raw (510, 320) -> snap (500, 300), center (600, 400)
  const p2 = computeSnappedPlacement({
    pointerX: 610,
    pointerY: 420,
    gridSize: 100,
    widthUnits: 2,
    heightUnits: 2
  });
  assert.deepEqual(p2, {
    x: 500,
    y: 300,
    centerX: 600,
    centerY: 400,
    widthPx: 200,
    heightPx: 200
  });

  // 3x3 boss (150x150 on 50px grid): pointer at (320, 220) -> raw (245, 145) -> snap (250, 150), center (325, 225)
  const p3 = computeSnappedPlacement({
    pointerX: 320,
    pointerY: 220,
    gridSize: 50,
    widthUnits: 3,
    heightUnits: 3
  });
  assert.deepEqual(p3, {
    x: 250,
    y: 150,
    centerX: 325,
    centerY: 225,
    widthPx: 150,
    heightPx: 150
  });
});

test("computeSnappedPlacement supports custom snapFn and freePlacement Shift mode", () => {
  let receivedRaw = null;
  const customSnap = computeSnappedPlacement({
    pointerX: 432,
    pointerY: 287,
    gridSize: 100,
    widthUnits: 2,
    heightUnits: 2,
    freePlacement: false,
    snapFn: (pt) => {
      receivedRaw = pt;
      return { x: 350, y: 200 };
    }
  });
  assert.deepEqual(receivedRaw, { x: 332, y: 187 });
  assert.deepEqual(customSnap, {
    x: 350,
    y: 200,
    centerX: 450,
    centerY: 300,
    widthPx: 200,
    heightPx: 200
  });

  // Shift freePlacement ignores snapFn and uses rounded exact coordinates
  let snapCalledInFreeMode = false;
  const free = computeSnappedPlacement({
    pointerX: 432.4,
    pointerY: 287.6,
    gridSize: 100,
    widthUnits: 2,
    heightUnits: 2,
    freePlacement: true,
    snapFn: () => {
      snapCalledInFreeMode = true;
      return { x: 0, y: 0 };
    }
  });
  assert.equal(snapCalledInFreeMode, false);
  assert.deepEqual(free, {
    x: 332,
    y: 188,
    centerX: 432,
    centerY: 288,
    widthPx: 200,
    heightPx: 200
  });
});

test("placeBossTokenOnCanvas and BossFxEngine.promptTokenPlacement return { cancelled: true } safely outside Foundry", async () => {
  const direct = await placeBossTokenOnCanvas({ name: "Ignis", widthUnits: 2, heightUnits: 2 });
  assert.deepEqual(direct, { cancelled: true });

  const fx = new BossFxEngine();
  const viaEngine = await fx.promptTokenPlacement({ name: "Malakor" });
  assert.deepEqual(viaEngine, { cancelled: true });
});
