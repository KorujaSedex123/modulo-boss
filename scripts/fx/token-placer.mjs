/**
 * Interactive spell-template-style Boss token placement tool for Foundry VTT v14.
 * Renders a glowing PIXI arrival reticle + semi-transparent ghost token on canvas
 * with grid snapping (Shift for free placement), wheel rotation, and full teardown.
 * Pure helper computeSnappedPlacement is safe to import and test in Node.
 */

import { getPresetById } from "./shader-presets.mjs";
import { hexToPixiInt } from "./fallback-renderer.mjs";
import { t } from "../i18n.mjs";

/**
 * Compute snapped (or free) top-left and center coordinates for a boss token footprint.
 * Safe in Node without Foundry globals.
 * @param {object} params
 * @param {number} params.pointerX
 * @param {number} params.pointerY
 * @param {number} [params.gridSize=100]
 * @param {number} [params.widthUnits=1]
 * @param {number} [params.heightUnits=1]
 * @param {boolean} [params.freePlacement=false]
 * @param {Function|null} [params.snapFn=null]
 * @returns {{ x: number, y: number, centerX: number, centerY: number, widthPx: number, heightPx: number }}
 */
export function computeSnappedPlacement({
  pointerX,
  pointerY,
  gridSize = 100,
  widthUnits = 1,
  heightUnits = 1,
  freePlacement = false,
  snapFn = null
} = {}) {
  const safeGrid = Number.isFinite(Number(gridSize)) && Number(gridSize) > 0 ? Number(gridSize) : 100;
  const safePxX = Number.isFinite(Number(pointerX)) ? Number(pointerX) : 0;
  const safePxY = Number.isFinite(Number(pointerY)) ? Number(pointerY) : 0;
  const widthPx = Math.max(1, Number(widthUnits) || 1) * safeGrid;
  const heightPx = Math.max(1, Number(heightUnits) || 1) * safeGrid;

  const rawX = safePxX - widthPx / 2;
  const rawY = safePxY - heightPx / 2;

  if (freePlacement) {
    const x = Math.round(rawX);
    const y = Math.round(rawY);
    return {
      x,
      y,
      centerX: Math.round(rawX + widthPx / 2),
      centerY: Math.round(rawY + heightPx / 2),
      widthPx,
      heightPx
    };
  }

  let x = Math.round(rawX / safeGrid) * safeGrid;
  let y = Math.round(rawY / safeGrid) * safeGrid;

  if (typeof snapFn === "function") {
    try {
      const snapped = snapFn({ x: rawX, y: rawY });
      if (snapped && Number.isFinite(snapped.x) && Number.isFinite(snapped.y)) {
        x = snapped.x;
        y = snapped.y;
      }
    } catch {
      // Keep default grid snap if custom snapFn throws
    }
  }

  return {
    x,
    y,
    centerX: x + widthPx / 2,
    centerY: y + heightPx / 2,
    widthPx,
    heightPx
  };
}

function createPlacerHud({ name, img, theme, photosensitive, onCancel }) {
  const doc = globalThis.document;
  if (!doc?.createElement || !doc?.body) return null;

  const existing = doc.getElementById("boss-encounter-placer-hud");
  if (existing) existing.remove();

  const hud = doc.createElement("div");
  hud.id = "boss-encounter-placer-hud";
  hud.className = [
    "boss-encounter-overlay",
    "boss-encounter-themed",
    `boss-encounter-theme-${theme || "ember"}`,
    "boss-encounter-placer-hud",
    photosensitive ? "boss-encounter-photosensitive" : ""
  ]
    .filter(Boolean)
    .join(" ");

  if (img) {
    const portrait = doc.createElement("img");
    portrait.className = "boss-encounter-placer-portrait";
    portrait.src = img;
    portrait.alt = name;
    hud.appendChild(portrait);
  }

  const info = doc.createElement("div");
  info.className = "boss-encounter-placer-info";

  const title = doc.createElement("div");
  title.className = "boss-encounter-placer-title";
  title.textContent = `${t("BOSS_ENCOUNTER.Overlays.Placer.TitlePrefix", "Posicionar Aparição:")} ${name}`;
  info.appendChild(title);

  const hints = doc.createElement("div");
  hints.className = "boss-encounter-placer-hints";
  const hintTexts = [
    t("BOSS_ENCOUNTER.Overlays.Placer.HintClick", "Clique Esq: Invocar"),
    t("BOSS_ENCOUNTER.Overlays.Placer.HintRotate", "Scroll: Girar"),
    t("BOSS_ENCOUNTER.Overlays.Placer.HintFree", "Shift: Livre"),
    t("BOSS_ENCOUNTER.Overlays.Placer.HintCancel", "ESC / Dir: Cancelar")
  ];
  for (const label of hintTexts) {
    const pill = doc.createElement("span");
    pill.className = "boss-encounter-placer-pill";
    pill.textContent = label;
    hints.appendChild(pill);
  }
  info.appendChild(hints);
  hud.appendChild(info);

  const cancelBtn = doc.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "boss-encounter-placer-cancel";
  cancelBtn.textContent = t("BOSS_ENCOUNTER.Overlays.Placer.Cancel", "Cancelar");
  cancelBtn.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    onCancel();
  });
  hud.appendChild(cancelBtn);

  hud.addEventListener("pointerdown", (ev) => {
    ev.stopPropagation();
  });

  doc.body.appendChild(hud);
  return hud;
}

/**
 * Interactively place a Boss token on the Foundry canvas with a spell-template reticle.
 * Returns { cancelled: true } immediately when Foundry canvas/PIXI/DOM are unavailable.
 * @param {object} [options]
 * @returns {Promise<{ cancelled: boolean, x?: number, y?: number, centerX?: number, centerY?: number, rotation?: number }>}
 */
export async function placeBossTokenOnCanvas({
  name = "Chefão",
  img = "",
  widthUnits = 1,
  heightUnits = 1,
  theme = "ember",
  arrivalPresetId = "",
  radius = null
} = {}) {
  const canvasRef = globalThis.canvas;
  const PIXIRef = globalThis.PIXI;
  const doc = globalThis.document;
  const win = globalThis.window;

  const board =
    canvasRef?.app?.view ??
    canvasRef?.app?.canvas ??
    doc?.getElementById?.("board") ??
    null;

  const layer = canvasRef?.interface ?? canvasRef?.effects ?? canvasRef?.stage ?? null;

  if (!canvasRef?.ready || !board || !layer || !PIXIRef?.Container || !PIXIRef?.Graphics) {
    return { cancelled: true };
  }

  const gridSize = canvasRef.grid?.size || 100;
  const photosensitive = Boolean(
    canvasRef.photosensitiveMode ||
      doc?.body?.classList?.contains?.("boss-encounter-photosensitive")
  );

  const preset = getPresetById(arrivalPresetId);
  const accentHex = preset?.primaryColor ?? "#f59e0b";
  const accentColor = hexToPixiInt(accentHex, 0xf59e0b);
  const secondaryColor = hexToPixiInt(preset?.secondaryColor, 0xfef08a);

  const initPointerX =
    canvasRef.stage?.pivot?.x ??
    (canvasRef.scene?.dimensions?.sceneWidth ?? gridSize * 10) / 2;
  const initPointerY =
    canvasRef.stage?.pivot?.y ??
    (canvasRef.scene?.dimensions?.sceneHeight ?? gridSize * 10) / 2;

  let currentPlacement = computeSnappedPlacement({
    pointerX: initPointerX,
    pointerY: initPointerY,
    gridSize,
    widthUnits,
    heightUnits,
    freePlacement: false
  });

  const auraRadius =
    typeof radius === "number" && Number.isFinite(radius) && radius > 0
      ? radius
      : Math.max(gridSize * 1.8, Math.max(currentPlacement.widthPx, currentPlacement.heightPx) * 1.35);

  return new Promise((resolve) => {
    let settled = false;
    let rotationDeg = 0;
    let hudEl = null;

    const container = new PIXIRef.Container();
    container.x = currentPlacement.centerX;
    container.y = currentPlacement.centerY;
    container.zIndex = 980;
    container.eventMode = "none";
    container.interactiveChildren = false;

    const reticle = new PIXIRef.Graphics();
    const rotGroup = new PIXIRef.Container();
    const footprint = new PIXIRef.Graphics();

    const drawReticle = (pulseAlpha = 1.0) => {
      reticle.clear();
      const fillAlpha = (photosensitive ? 0.1 : 0.14) * pulseAlpha;
      const ringAlpha = (photosensitive ? 0.6 : 0.85) * pulseAlpha;

      reticle.lineStyle(0);
      reticle.beginFill(accentColor, fillAlpha);
      reticle.drawCircle(0, 0, auraRadius);
      reticle.endFill();

      reticle.lineStyle(Math.max(2.5, gridSize * 0.03), accentColor, ringAlpha);
      reticle.drawCircle(0, 0, auraRadius);

      reticle.lineStyle(Math.max(1.5, gridSize * 0.018), secondaryColor, ringAlpha * 0.65);
      reticle.drawCircle(0, 0, auraRadius * 0.72);
    };

    const drawFootprint = () => {
      const { widthPx, heightPx } = currentPlacement;
      footprint.clear();
      footprint.lineStyle(Math.max(2, gridSize * 0.025), secondaryColor, 0.9);
      footprint.beginFill(accentColor, 0.12);
      footprint.drawRect(-widthPx / 2, -heightPx / 2, widthPx, heightPx);
      footprint.endFill();

      // Directional facing chevron at bottom of token footprint (Foundry 0 deg faces south)
      const arrowY = heightPx / 2 + Math.max(8, gridSize * 0.1);
      const arrowSpan = Math.max(10, gridSize * 0.16);
      footprint.lineStyle(0);
      footprint.beginFill(secondaryColor, 0.92);
      footprint.moveTo(0, arrowY + arrowSpan * 0.75);
      footprint.lineTo(-arrowSpan * 0.65, arrowY - arrowSpan * 0.2);
      footprint.lineTo(arrowSpan * 0.65, arrowY - arrowSpan * 0.2);
      footprint.closePath();
      footprint.endFill();
    };

    drawReticle(1.0);
    drawFootprint();
    container.addChild(reticle);

    if (img && typeof img === "string" && PIXIRef.Sprite?.from) {
      try {
        const ghost = PIXIRef.Sprite.from(img);
        ghost.anchor?.set?.(0.5);
        ghost.width = currentPlacement.widthPx;
        ghost.height = currentPlacement.heightPx;
        ghost.alpha = 0.72;
        ghost.eventMode = "none";
        rotGroup.addChild(ghost);
      } catch {
        // Ignore invalid sprite texture path and render reticle + footprint only
      }
    }

    rotGroup.addChild(footprint);
    container.addChild(rotGroup);
    layer.addChild(container);
    if (layer.sortableChildren) {
      layer.sortChildren?.();
    }

    const startTime =
      typeof performance !== "undefined" && typeof performance.now === "function"
        ? performance.now()
        : Date.now();

    const ticker = canvasRef.app?.ticker ?? null;
    const onTick = () => {
      if (settled || photosensitive) return;
      const now =
        typeof performance !== "undefined" && typeof performance.now === "function"
          ? performance.now()
          : Date.now();
      const t = (now - startTime) / 1000;
      const pulse = 0.8 + 0.2 * Math.sin(t * 3.6);
      drawReticle(pulse);
    };
    if (ticker && !photosensitive) {
      ticker.add(onTick);
    }

    const toCanvasPoint = (ev) => {
      if (typeof canvasRef.canvasCoordinatesFromClient === "function") {
        const pt = canvasRef.canvasCoordinatesFromClient({ x: ev.clientX, y: ev.clientY });
        if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)) return pt;
      }
      if (typeof canvasRef.stage?.toLocal === "function") {
        const pt = canvasRef.stage.toLocal({ x: ev.clientX, y: ev.clientY });
        if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)) return pt;
      }
      const rect = board.getBoundingClientRect?.();
      if (rect) {
        return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
      }
      return { x: initPointerX, y: initPointerY };
    };

    const updateFromEvent = (ev) => {
      const pt = toCanvasPoint(ev);
      const freePlacement = Boolean(ev.shiftKey);
      const snapMode =
        globalThis.CONST?.GRID_SNAPPING_MODES?.TOP_LEFT_VERTEX ??
        globalThis.CONST?.GRID_SNAPPING_MODES?.VERTEX ??
        undefined;

      const snapFn =
        !freePlacement && typeof canvasRef.grid?.getSnappedPoint === "function"
          ? (rawPt) =>
              snapMode !== undefined
                ? canvasRef.grid.getSnappedPoint(rawPt, { mode: snapMode })
                : canvasRef.grid.getSnappedPoint(rawPt)
          : null;

      currentPlacement = computeSnappedPlacement({
        pointerX: pt.x,
        pointerY: pt.y,
        gridSize,
        widthUnits,
        heightUnits,
        freePlacement,
        snapFn
      });

      container.x = currentPlacement.centerX;
      container.y = currentPlacement.centerY;
    };

    const cleanup = () => {
      if (ticker) {
        ticker.remove(onTick);
      }
      board.removeEventListener("pointermove", onPointerMove, true);
      board.removeEventListener("wheel", onWheel, true);
      board.removeEventListener("pointerdown", onPointerDown, true);
      board.removeEventListener("contextmenu", onContextMenu, true);
      win?.removeEventListener?.("keydown", onKeyDown, true);

      try {
        if (container.parent) {
          container.parent.removeChild(container);
        }
        container.destroy({ children: true });
      } catch {
        // Ignore PIXI cleanup errors if canvas tore down
      }

      if (hudEl?.parentNode) {
        hudEl.parentNode.removeChild(hudEl);
      }
      hudEl = null;
    };

    const finish = (result) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const onPointerMove = (ev) => {
      if (settled) return;
      updateFromEvent(ev);
    };

    const onWheel = (ev) => {
      if (settled) return;
      const step = ev.shiftKey ? 45 : 15;
      const dir = ev.deltaY >= 0 ? 1 : -1;
      rotationDeg = (((rotationDeg + dir * step) % 360) + 360) % 360;
      rotGroup.rotation = (rotationDeg * Math.PI) / 180;
      ev.preventDefault();
      ev.stopPropagation();
    };

    const onPointerDown = (ev) => {
      if (settled) return;
      if (ev.button === 0) {
        updateFromEvent(ev);
        ev.preventDefault();
        ev.stopImmediatePropagation();
        finish({
          cancelled: false,
          x: currentPlacement.x,
          y: currentPlacement.y,
          centerX: currentPlacement.centerX,
          centerY: currentPlacement.centerY,
          rotation: rotationDeg
        });
      } else if (ev.button === 2) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        finish({ cancelled: true });
      }
    };

    const onContextMenu = (ev) => {
      if (settled) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
    };

    const onKeyDown = (ev) => {
      if (settled) return;
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        finish({ cancelled: true });
      }
    };

    hudEl = createPlacerHud({
      name,
      img,
      theme,
      photosensitive,
      onCancel: () => finish({ cancelled: true })
    });

    board.addEventListener("pointermove", onPointerMove, true);
    board.addEventListener("wheel", onWheel, { passive: false, capture: true });
    board.addEventListener("pointerdown", onPointerDown, true);
    board.addEventListener("contextmenu", onContextMenu, true);
    win?.addEventListener?.("keydown", onKeyDown, true);
  });
}
